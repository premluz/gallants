// Retention in the device store (ADR-034, decision 9; ADR-036; part of TEST-025): by
// the device's own clock, at start and after a sync, the payloads of a Call closed a
// full period ago are deleted, what arrives late for it is filed empty, and what this
// device has not sent yet is left whole until the Keep has it.
import { EVENT, type SignedEvent, verifyEvent } from "@gallants/protocol";
import {
  ALDA,
  CATO,
  CIRCLE,
  DARA,
  entityId,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import {
  dispatchFounding,
  marshalGrant,
  openCall,
  summon,
} from "@gallants/protocol/testing/dispatch";
import { expect, test } from "vitest";
import { type SqlDriver, text } from "./sql.ts";
import { LocalStore } from "./store.ts";
import { openMemoryDriver } from "./wasm-driver.ts";
import type { KeepTransport } from "./wire.ts";

const DAY_MS = 86_400_000;
const PERIOD_MS = 90 * DAY_MS;
const CLOSED_AT = 10 * DAY_MS;
const CALL = entityId("device-kept-call");
const REPORT = entityId(`report-of-${CALL}`);
const NEED = "Invented need";
const THANKS = "Invented thanks, written late";

const closed = makeEvent({
  type: EVENT.callClosed,
  by: CATO,
  entity: CALL,
  lamport: 12,
  auth: marshalGrant,
  createdAt: CLOSED_AT,
  fields: { outcome: "done" },
});
const sent = summon(entityId("device-kept-summons"), CALL, ALDA);
const helpDone = [...dispatchFounding, ...openCall(CALL), sent, closed];
const late = makeEvent({
  type: EVENT.reportFeedback,
  by: DARA,
  entity: REPORT,
  lamport: 20,
  visibility: "role:warden+participants",
  fields: { helped: "yes", note: THANKS },
});

function serving(events: readonly SignedEvent[]): KeepTransport {
  return {
    keep: "test",
    persona: DARA.publicKey,
    push: async (pushed) =>
      pushed.map(({ id }) => ({ id, status: "accepted" })),
    pull: async () => ({
      events: [...events],
      cursor: "1",
      more: false,
      lineage: "a",
    }),
  };
}

function bodies(db: SqlDriver): string[] {
  return db.all("select body from events").map((row) => text(row, "body"));
}

function held(db: SqlDriver, words: string): boolean {
  return bodies(db).some((body) => body.includes(words));
}

/** A store that has pulled the finished help, with its clock still at the closing. */
async function withHelpDone() {
  const db = await openMemoryDriver();
  const clock = { now: CLOSED_AT };
  const open = () => new LocalStore(db, ROOT.publicKey, () => clock.now);
  const report = await open().sync(serving(helpDone), [CIRCLE]);
  expect(report.failed).toBeNull();
  expect(held(db, NEED)).toBe(true);
  return { db, clock, open };
}

test("a start a full period after the closing deletes the payloads, not before", async () => {
  const { db, clock, open } = await withHelpDone();
  clock.now = CLOSED_AT + PERIOD_MS - 1;
  open();
  expect(held(db, NEED)).toBe(true);
  clock.now = CLOSED_AT + PERIOD_MS;
  const store = open();
  expect(held(db, NEED)).toBe(false);
  expect(held(db, '"outcome":"done"')).toBe(true);
  for (const body of bodies(db)) {
    expect(verifyEvent(JSON.parse(body)).status).toBe("valid");
  }
  // With its opening emptied, the Call is no longer in what the device shows.
  expect(store.readModel(CIRCLE).calls[CALL]).toBeUndefined();
});

test("a sync applies the rule, and what arrives late for the Call is filed empty", async () => {
  const { db, clock, open } = await withHelpDone();
  const store = open();
  clock.now = CLOSED_AT + PERIOD_MS;
  await store.sync(serving(helpDone), [CIRCLE]);
  expect(held(db, NEED)).toBe(false);
  await store.sync(serving([...helpDone, late]), [CIRCLE]);
  expect(bodies(db).some((body) => body.includes(late.id))).toBe(true);
  expect(held(db, THANKS)).toBe(false);
});

test("what this device has not sent is left whole until the Keep has it", async () => {
  const { db, clock, open } = await withHelpDone();
  open().record(late);
  clock.now = CLOSED_AT + PERIOD_MS;
  const store = open();
  expect(held(db, NEED)).toBe(false);
  expect(held(db, THANKS)).toBe(true);
  await store.sync(serving(helpDone), [CIRCLE]);
  expect(held(db, THANKS)).toBe(false);
});
