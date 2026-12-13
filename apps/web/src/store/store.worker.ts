// The device's local store (REQ-045) for the web app. It runs in a dedicated worker
// because the OPFS database needs synchronous file handles, which pages do not get.
import { type Hex, ORDER_SCOPE } from "@gallants/protocol";
import { LocalStore, type SqlDriver } from "@gallants/store";
import { openOpfsDriver, removeOpfsFile } from "@gallants/store/wasm";
import { keepTransport } from "../keepTransport.ts";
import { answerAudit } from "./auditWorker.ts";
import { chronicleView, membersOf } from "./chronicleView.ts";
import {
  type CircleSource,
  circleSummaries,
  circleView,
  recognizedChapters,
  summonedElsewhere,
} from "./circleView.ts";
import { answerImage } from "./imageWorker.ts";
import { keepConsoleView } from "./keepConsoleView.ts";
import {
  parseRequest,
  requestIdOf,
  type StoreCall,
  type StoreReply,
} from "./messages.ts";
import { moderationView } from "./moderationView.ts";
import { noticesView } from "./noticeView.ts";
import { orderQueueView } from "./orderQueueView.ts";
import { questsView } from "./questView.ts";
import { sync } from "./syncWorker.ts";

type WorkerPort = {
  postMessage(message: StoreReply): void;
  addEventListener(
    type: "message",
    listener: (event: MessageEvent) => void,
  ): void;
};
const port: WorkerPort = globalThis;

type Opened = { driver: SqlDriver; store: LocalStore; filename: string };
let opened: Opened | null = null;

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

async function answer(call: StoreCall): Promise<unknown> {
  switch (call.kind) {
    case "open": {
      if (opened !== null) throw new Error("the store is already open");
      const driver = await openOpfsDriver(call.filename);
      const local = new LocalStore(driver, call.root);
      opened = { driver, store: local, filename: call.filename };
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
      return keepTransport(call.keep, call.identity).searchQuests(
        new URLSearchParams(call.query),
      );
    case "summoned":
      return summonedElsewhere(
        source(),
        call.persona,
        store().circlesJoinedBy(call.persona),
      );
    case "chapters":
      return recognizedChapters(source());
    case "circle":
      return circleView(
        source(),
        call.scope,
        new Set(store().entitiesAwaiting(call.scope)),
      );
    case "sync":
      return sync(store(), call);
    case "audit":
    case "auditSync":
    case "export":
      return answerAudit(
        {
          store: store(),
          source: source(),
          joined: (personas) =>
            membersOf(source(), personas, (p) => store().circlesJoinedBy(p)),
          transportFor: (keep, identity) => keepTransport(keep, identity),
          now: Date.now(),
        },
        call,
      );
    case "orderQueue":
      return orderQueueView(source(), call.personas);
    case "keepConsole":
      return keepConsoleView(source(), call.personas, store().status().waiting);
    case "keepStatus":
      return keepTransport(call.keep, call.identity).keepStatus();
    case "notices": {
      const joined = (p: Hex) => store().circlesJoinedBy(p);
      const list = store().notices().list;
      return noticesView({ circles: source(), joined, list }, call.personas);
    }
    case "readNotices":
      store().notices().markRead(call.keys);
      return null;
    case "pushDevice": {
      const transport = keepTransport(call.keep, call.identity);
      const body = call.body ?? undefined;
      return transport.pushDevice(call.method, call.path, body);
    }
    case "keepImage":
    case "image":
      return answerImage(store(), call, (keep, identity) =>
        keepTransport(keep, identity),
      );
    case "ownPayloads":
      return store().ownPayloads(call.author);
    case "wipe": {
      if (opened === null) throw new Error("the store is not open");
      const { driver, filename } = opened;
      driver.close();
      opened = null;
      return removeOpfsFile(filename);
    }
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
