import { EVENT } from "@gallants/protocol";
import {
  CIRCLE,
  DARA,
  entityId,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { BACKOFF, backoffMs } from "./outbox.ts";
import { LocalStore } from "./store.ts";
import { openMemoryDriver } from "./wasm-driver.ts";
import { parsePullPage, parsePushOutcomes } from "./wire.ts";

const request = makeEvent({
  type: EVENT.reportSubmitted,
  by: DARA,
  entity: entityId("store-unit"),
  lamport: 1,
  fields: { summary: "Invented request" },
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

test("recording the same local event twice is refused, not silently merged", async () => {
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  store.record(request);
  expect(() => store.record(request)).toThrow();
  expect(store.status().waiting).toBe(1);
});
