import assert from "node:assert/strict";
import { once } from "node:events";
import type { Server } from "node:net";
import { parseEvent, type SignedEvent } from "@gallants/protocol";
import { DARA } from "@gallants/protocol/testing";
import { HttpTransport, LocalStore } from "@gallants/store";
import { openMemoryDriver } from "@gallants/store/wasm";
import { startCuttingProxy } from "../testing/cutting-proxy.ts";
import { syncUntilSettled } from "../testing/harness.ts";
import {
  CIRCLE,
  profile,
  ROOT,
  report,
  reviewByBran,
  steward,
  warden,
  wardenRevoked,
} from "../testing/scenario.ts";
import { buildKeepImage, KeepContainer } from "./keep-container.ts";

const LOOPBACK = "127.0.0.1";
/** Nothing listens here: a device pointed at it is offline. */
const UNREACHABLE = "http://127.0.0.1:9";
const BATCH = 100;

async function device() {
  const driver = await openMemoryDriver();
  const clock = { now: 0 };
  const open = () => new LocalStore(driver, ROOT.publicKey, () => clock.now);
  return { clock, open, store: open() };
}

async function seed(
  keep: KeepContainer,
  events: readonly SignedEvent[],
): Promise<void> {
  const writer = new HttpTransport(keep.url, DARA);
  for (let i = 0; i < events.length; i += BATCH) {
    const outcomes = await writer.push(events.slice(i, i + BATCH));
    assert.ok(
      outcomes.every((o) => o.status !== "rejected"),
      "seed events must be accepted",
    );
  }
}

/** Every event id the containerized Keep serves for a scope, over plain HTTP. */
async function idsOnKeep(
  keep: KeepContainer,
  scope: string,
): Promise<string[]> {
  const reader = new HttpTransport(keep.url, DARA);
  const ids: string[] = [];
  let cursor: string | null = null;
  for (;;) {
    const page = await reader.pull(scope, cursor);
    for (const input of page.events) {
      const event = parseEvent(input);
      if (event === null) throw new Error("the Keep served a malformed event");
      ids.push(event.id);
    }
    if (!page.more) return ids;
    cursor = page.cursor;
  }
}

async function test007(keep: KeepContainer): Promise<object> {
  const { clock, open, store } = await device();
  const written = [
    profile(1, "Dara"),
    report("c-offline-1", 1),
    report("c-offline-2", 2),
  ];
  for (const event of written) store.record(event);
  const offline = await store.sync(new HttpTransport(UNREACHABLE, DARA), [
    CIRCLE,
  ]);
  assert.notEqual(offline.failed, null, "an offline sync must report failure");
  const restarted = open();
  assert.equal(
    restarted.status().waiting,
    3,
    "queued writes survive the restart",
  );
  await syncUntilSettled(restarted, new HttpTransport(keep.url, DARA), clock);
  const onKeep = await idsOnKeep(keep, CIRCLE);
  assert.deepEqual(onKeep.sort(), [written[1]?.id, written[2]?.id].sort());
  return { arrivedOnce: onKeep.length };
}

async function test008(keep: KeepContainer): Promise<object> {
  await seed(
    keep,
    Array.from({ length: 600 }, (_, i) => report(`c-other-${i}`, i + 1)),
  );
  const proxy = startCuttingProxy(
    { host: LOOPBACK, port: keep.port() },
    { seed: 80, cutRate: 0.3 },
  );
  proxy.server.listen(0, LOOPBACK);
  await once(proxy.server, "listening");
  try {
    const { clock, store } = await device();
    for (let i = 0; i < 150; i += 1) store.record(report(`c-mine-${i}`, i + 1));
    const rounds = await syncUntilSettled(
      store,
      new HttpTransport(urlOf(proxy.server), DARA),
      clock,
    );
    const onKeep = await idsOnKeep(keep, CIRCLE);
    assert.equal(new Set(onKeep).size, 750, "no event lost on the Keep");
    assert.equal(onKeep.length, 750, "no event duplicated on the Keep");
    assert.equal(
      store.countEvents(CIRCLE),
      750,
      "the device holds everything once",
    );
    assert.ok(
      proxy.cuts.toKeep > 0 && proxy.cuts.toClient > 0,
      "cuts happened both ways",
    );
    return { rounds, cuts: proxy.cuts, events: onKeep.length };
  } finally {
    proxy.server.close();
  }
}

async function test009(keep: KeepContainer): Promise<object> {
  const request = report("c-review", 3);
  await seed(keep, [steward, warden, request]);
  const { clock, store } = await device();
  const transport = new HttpTransport(keep.url, DARA);
  await syncUntilSettled(store, transport, clock);
  await seed(keep, [wardenRevoked]);
  const review = reviewByBran(request, 5);
  store.record(review);
  await syncUntilSettled(store, transport, clock);
  const [rejection] = store.status().rejected;
  assert.equal(rejection?.id, review.id);
  assert.equal(rejection?.reason, "unauthorized");
  return { rejected: rejection.reason };
}

function urlOf(server: Server): string {
  const address = server.address();
  if (address === null || typeof address === "string")
    throw new Error("proxy not on TCP");
  return `http://${LOOPBACK}:${address.port}`;
}

const SCENARIOS = {
  "TEST-007": test007,
  "TEST-008": test008,
  "TEST-009": test009,
};

buildKeepImage();
for (const [name, run] of Object.entries(SCENARIOS)) {
  const keep = await KeepContainer.start(
    `gallants-${name.toLowerCase()}`,
    ROOT.publicKey,
  );
  try {
    console.log(`CONTAINER ${name} passed ${JSON.stringify(await run(keep))}`);
  } catch (error) {
    console.error(`CONTAINER ${name} failed\n${keep.logs()}`);
    throw error;
  } finally {
    keep.stop();
  }
}
