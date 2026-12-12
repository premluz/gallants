// The device's local store (REQ-045) for the web app. It runs in a dedicated worker
// because the OPFS database needs synchronous file handles, which pages do not get.
import { foundingKeyOf, ORDER_SCOPE } from "@gallants/protocol";
import { HttpTransport, LocalStore, type SqlDriver } from "@gallants/store";
import { openOpfsDriver } from "@gallants/store/wasm";
import { chronicleView, membersOf } from "./chronicleView.ts";
import {
  type CircleSource,
  circleSummaries,
  circleView,
  summonedElsewhere,
} from "./circleView.ts";
import { answerImage, uploadPending } from "./imageWorker.ts";
import {
  parseRequest,
  requestIdOf,
  type StoreCall,
  type StoreReply,
  type SyncSummary,
} from "./messages.ts";
import { moderationView } from "./moderationView.ts";
import { questsView } from "./questView.ts";

type WorkerPort = {
  postMessage(message: StoreReply): void;
  addEventListener(
    type: "message",
    listener: (event: MessageEvent) => void,
  ): void;
};
const port: WorkerPort = globalThis;

let opened: { driver: SqlDriver; store: LocalStore } | null = null;

function store(): LocalStore {
  if (opened === null) throw new Error("the store is not open");
  return opened.store;
}

function source(): CircleSource {
  const local = store();
  return {
    state: (scope) => local.readModel(scope),
    readers: (scope) => local.readers(scope),
    order: () => local.readModel(ORDER_SCOPE),
    holding: (type) => local.scopesHolding(type),
  };
}

/**
 * Push what this device made, then pull the scopes it follows (SPEC-005). A Circle is
 * pulled only once the Keep counts the persona a member; until then its join and the
 * founding events are pushed and wait there.
 */
async function sync(
  call: Extract<StoreCall, { kind: "sync" }>,
): Promise<SyncSummary> {
  const transport = new HttpTransport(call.keep, call.identity);
  if (call.isRetry) store().retryNow();
  const listed = await readableOf(transport, call);
  // A Circle the Keep lists and the persona never joined is one a Summons or an
  // agreement to assist opened (ADR-023, decision 15); answers there are pushed too.
  const circles = new Set([...call.circles, ...listed.readable]);
  const pushTo = [...call.scopes, ...circles];
  try {
    await uploadPending(store(), transport);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const { waiting } = store().status();
    return { pushed: 0, pulled: 0, waiting, failed: `images: ${message}` };
  }
  const report = await store().sync(transport, pushTo, [
    ...call.scopes,
    ...listed.readable,
  ]);
  return {
    pushed: report.pushed.sent,
    pulled: report.pulled.reduce((sum, page) => sum + page.stored, 0),
    waiting: store().status().waiting,
    failed: report.failed?.message ?? listed.failed,
  };
}

/**
 * The Circles the Keep lets this persona read; a failed hello reads none and says why.
 * The hello predates the push, so it still lists a Circle this push leaves.
 */
async function readableOf(
  transport: HttpTransport,
  { circles, left }: { circles: readonly string[]; left: readonly string[] },
): Promise<{ readable: string[]; failed: string | null }> {
  if (circles.length === 0) return { readable: [], failed: null };
  try {
    const listed = await transport.scopes();
    return {
      readable: listed.filter(
        (scope) => foundingKeyOf(scope) !== null && !left.includes(scope),
      ),
      failed: null,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { readable: [], failed: `hello: ${message}` };
  }
}

async function answer(call: StoreCall): Promise<unknown> {
  switch (call.kind) {
    case "open": {
      if (opened !== null) throw new Error("the store is already open");
      const driver = await openOpfsDriver(call.filename);
      opened = { driver, store: new LocalStore(driver, call.root) };
      return null;
    }
    case "record":
      store().record(call.event);
      return null;
    case "profile":
      return store().readModel(call.scope).profiles[call.persona] ?? null;
    case "skills":
      return store().readModel(ORDER_SCOPE).skills;
    case "head":
      return store().head(call.scope, call.type, call.author);
    case "circles":
      return circleSummaries(
        source(),
        call.persona,
        store().circlesJoinedBy(call.persona),
      );
    case "chronicle":
      return chronicleView(
        source(),
        membersOf(source(), call.personas, (p) => store().circlesJoinedBy(p)),
        call.personas,
      );
    case "quests":
      return questsView(
        source(),
        membersOf(source(), call.personas, (p) => store().circlesJoinedBy(p)),
      );
    case "moderation":
      return moderationView(
        source(),
        membersOf(source(), call.personas, (p) => store().circlesJoinedBy(p)),
        call.personas,
        (id) => store().isPending(id),
      );
    case "keepQuests":
      return new HttpTransport(call.keep, call.identity).searchQuests(
        new URLSearchParams(call.query),
      );
    case "summoned":
      return summonedElsewhere(
        source(),
        call.persona,
        store().circlesJoinedBy(call.persona),
      );
    case "circle":
      return circleView(source(), call.scope);
    case "sync":
      return sync(call);
    case "keepImage":
    case "image":
      return answerImage(
        store(),
        call,
        (keep, identity) => new HttpTransport(keep, identity),
      );
    case "close":
      opened?.driver.close();
      opened = null;
      return null;
  }
}

async function reply(data: unknown): Promise<void> {
  // An unaddressed failure makes the page fail every waiting call.
  const id = requestIdOf(data);
  try {
    const value = await answer(parseRequest(data));
    port.postMessage({ id, ok: true, value });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    port.postMessage({ id, ok: false, message });
  }
}

// Opening is asynchronous, so requests are answered strictly in arrival order.
let queue: Promise<void> = Promise.resolve();
port.addEventListener("message", (event) => {
  queue = queue.then(() => reply(event.data));
});
