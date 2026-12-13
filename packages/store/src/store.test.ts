import { EVENT } from "@gallants/protocol";
import {
  CIRCLE,
  DARA,
  entityId,
  makeEvent,
  namedMember,
  ROOT,
  reportFields,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { BACKOFF, backoffMs } from "./outbox.ts";
import { LocalStore } from "./store.ts";
import { openMemoryDriver } from "./wasm-driver.ts";
import {
  type KeepTransport,
  parsePullPage,
  parsePushOutcomes,
} from "./wire.ts";

const request = makeEvent({
  type: EVENT.reportSubmitted,
  by: DARA,
  entity: entityId("store-unit"),
  lamport: 1,
  fields: reportFields("Invented request"),
});

test("backoff doubles from the first delay and stops at the cap", () => {
  expect(backoffMs(0)).toBe(BACKOFF.firstMs);
  expect(backoffMs(1)).toBe(2 * BACKOFF.firstMs);
  expect(backoffMs(100)).toBe(BACKOFF.maxMs);
});

test("malformed Keep answers fail loudly instead of being half-applied", () => {
  expect(() => parsePushOutcomes([{ id: "x", status: "maybe" }])).toThrow(
    /unknown status/,
  );
  expect(() => parsePushOutcomes([{ id: "x", status: "rejected" }])).toThrow();
  expect(() => parsePullPage({ events: [], cursor: "1" })).toThrow(/more/);
  expect(() => parsePullPage({ events: [], cursor: "1", more: false })).toThrow(
    /lineage/,
  );
  expect(
    parsePullPage({ events: [], cursor: "1", more: false, lineage: "a" })
      .cursor,
  ).toBe("1");
});

test("only rejected events can be discarded", async () => {
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  store.record(request);
  expect(() => store.discard(request.id)).toThrow(/not rejected/);
  expect(store.countEvents(CIRCLE, EVENT.reportSubmitted)).toBe(1);
});

test("an entity waits for the Keep until its events are accepted there", async () => {
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  store.record(request);
  expect(store.entitiesAwaiting(CIRCLE)).toEqual([request.header.entity]);
  expect(store.entitiesAwaiting("circle:elsewhere")).toEqual([]);
  const transport: KeepTransport = {
    keep: "test",
    persona: DARA.publicKey,
    push: async (events) =>
      events.map((event) => ({ id: event.id, status: "accepted" })),
    pull: async () => ({ events: [], cursor: "0", more: false, lineage: "a" }),
  };
  await store.sync(transport, [CIRCLE]);
  expect(store.entitiesAwaiting(CIRCLE)).toEqual([]);
});

test("recording the same local event twice is refused, not silently merged", async () => {
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  store.record(request);
  expect(() => store.record(request)).toThrow();
  expect(store.status().waiting).toBe(1);
});

test("a postponed event waits out its backoff unless a retry is asked for", async () => {
  const clock = { now: 1_000 };
  const store = new LocalStore(
    await openMemoryDriver(),
    ROOT.publicKey,
    () => clock.now,
  );
  store.record(request);
  const pushes: number[] = [];
  let isDown = true;
  const transport: KeepTransport = {
    keep: "test",
    persona: DARA.publicKey,
    push: async (events) => {
      if (isDown) throw new Error("the Keep is down");
      pushes.push(events.length);
      return events.map((event) => ({ id: event.id, status: "accepted" }));
    },
    pull: async () => ({ events: [], cursor: "0", more: false, lineage: "a" }),
  };

  expect((await store.sync(transport, [CIRCLE])).failed).not.toBeNull();
  isDown = false;
  expect((await store.sync(transport, [CIRCLE])).pushed.sent).toBe(0);
  expect(store.status().waiting).toBe(1);

  store.retryNow();
  expect((await store.sync(transport, [CIRCLE])).pushed.sent).toBe(1);
  expect(pushes).toEqual([1]);
  expect(store.status().waiting).toBe(0);
});

test("a sync sends only the events of its own scopes; the rest keep waiting", async () => {
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  store.record(request);
  const pushed: string[] = [];
  const transport: KeepTransport = {
    keep: "test",
    persona: DARA.publicKey,
    push: async (events) => {
      pushed.push(...events.map((event) => event.header.scope));
      return events.map((event) => ({ id: event.id, status: "accepted" }));
    },
    pull: async () => ({ events: [], cursor: "0", more: false, lineage: "a" }),
  };

  // REQ-034: another persona's session must not carry this scope's events.
  const other = await store.sync(transport, ["persona:elsewhere"]);
  expect(other.pushed.sent).toBe(0);
  expect(store.status().waiting).toBe(1);

  expect((await store.sync(transport, [CIRCLE])).pushed.sent).toBe(1);
  expect(pushed).toEqual([CIRCLE]);
  expect(store.status().waiting).toBe(0);
});

test("a Circle asked to join is pushed to but only pulled where the Keep lets it read", async () => {
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  store.record(namedMember(DARA));
  expect(store.circlesJoinedBy(DARA.publicKey)).toEqual([CIRCLE]);
  expect(store.circlesJoinedBy(ROOT.publicKey)).toEqual([]);
  const pulled: string[] = [];
  const transport: KeepTransport = {
    keep: "test",
    persona: DARA.publicKey,
    push: async (events) =>
      events.map((event) => ({ id: event.id, status: "accepted" })),
    pull: async (scope) => {
      pulled.push(scope);
      return { events: [], cursor: "0", more: false, lineage: "a" };
    },
  };
  const report = await store.sync(transport, [CIRCLE], []);
  expect(report.pushed.sent).toBe(1);
  expect(pulled).toEqual([]);
});

test("the head of a scope gives the next clock value and the author's latest event", async () => {
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  expect(store.head(CIRCLE, EVENT.reportSubmitted, DARA.publicKey)).toEqual({
    lamport: 0,
    latest: null,
  });
  store.record(request);
  const later = makeEvent({
    type: EVENT.reportSubmitted,
    by: DARA,
    entity: entityId("store-unit"),
    lamport: 7,
    fields: reportFields("Invented request, later"),
  });
  store.record(later);
  expect(store.head(CIRCLE, EVENT.reportSubmitted, DARA.publicKey)).toEqual({
    lamport: 7,
    latest: { id: later.id, entity: entityId("store-unit") },
  });
  expect(
    store.head(CIRCLE, EVENT.profileSet, DARA.publicKey).latest,
  ).toBeNull();
});
