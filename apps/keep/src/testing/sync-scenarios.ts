import assert from "node:assert/strict";
import { once } from "node:events";
import type { Server } from "node:net";
import { parseEvent, type SignedEvent } from "@gallants/protocol";
import { DARA } from "@gallants/protocol/testing";
import { HttpTransport, LocalStore } from "@gallants/store";
import { openMemoryDriver } from "@gallants/store/wasm";
import { bundleScenario } from "./bundle-scenario.ts";
import { startCuttingProxy } from "./cutting-proxy.ts";
import { dispatchScenario } from "./dispatch-scenario.ts";
import { syncUntilSettled } from "./harness.ts";
import { intakeScenario } from "./intake-http.ts";
import {
  CIRCLE,
  FOUNDING_IN_CIRCLE,
  founding,
  profile,
  ROOT,
  report,
  reviewByBran,
  roleHolders,
  steward,
  warden,
  wardenRevoked,
} from "./scenario.ts";
import { transferScenario } from "./transfer-scenario.ts";

/**
 * TEST-007 to TEST-009 over HTTP against any running Keep: one in a container
 * (EXP-004) or one on PostgreSQL (EXP-005). Each scenario needs an empty Keep.
 */
export type KeepEndpoint = { url: string; port(): number };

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
  keep: KeepEndpoint,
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
async function idsOnKeep(keep: KeepEndpoint, scope: string): Promise<string[]> {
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

/** Each scenario's Keep is empty, so it first holds the recognized, open test Circle. */
async function test007(keep: KeepEndpoint): Promise<object> {
  await seed(keep, founding);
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
  const inCircle = founding.filter((event) => event.header.scope === CIRCLE);
  assert.deepEqual(
    onKeep.sort(),
    [written[1]?.id, written[2]?.id, ...inCircle.map((e) => e.id)].sort(),
  );
  return { arrivedOnce: onKeep.length };
}

async function test008(keep: KeepEndpoint): Promise<object> {
  await seed(keep, [
    ...founding,
    ...Array.from({ length: 600 }, (_, i) => report(`c-other-${i}`, i + 1)),
  ]);
  const expected = 750 + FOUNDING_IN_CIRCLE;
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
    assert.equal(new Set(onKeep).size, expected, "no event lost on the Keep");
    assert.equal(onKeep.length, expected, "no event duplicated on the Keep");
    assert.equal(
      store.countEvents(CIRCLE),
      expected,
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

async function test009(keep: KeepEndpoint): Promise<object> {
  const request = report("c-review", 3);
  await seed(keep, [...founding, ...roleHolders, steward, warden, request]);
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

export const SCENARIOS = {
  "TEST-007": test007,
  "TEST-008": test008,
  "TEST-009": test009,
  BUNDLE: bundleScenario,
  INTAKE: intakeScenario,
  TRANSFER: transferScenario,
  DISPATCH: dispatchScenario,
};
