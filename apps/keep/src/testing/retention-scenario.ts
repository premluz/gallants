// Retention on the Keep (ADR-034, decisions 7 to 10; ADR-036; part of TEST-025), as a
// plain function so test:postgres runs what retention.test.ts runs on SQLite. A Call
// closed 90 days ago by the Keep's clock loses its personal payloads, a reader gets
// none of them, what arrives late for it is filed empty, and a rejected Report goes
// the same way.
import { EVENT, parseEvent, type SignedEvent } from "@gallants/protocol";
import {
  ALDA,
  BRAN,
  CATO,
  DARA,
  entityId,
  makeEvent,
  reportFields,
} from "@gallants/protocol/testing";
import type { Keep } from "../keep.ts";
import type { KeepStorage } from "../storage/keep-storage.ts";
import { callOf, dispatchRoles, marshal, summon } from "./dispatchEvents.ts";
import { found } from "./harness.ts";
import { CIRCLE, warden } from "./scenario.ts";

const DAY_MS = 86_400_000;
const PERIOD_DAYS = 90;
const CLOSED_AT = 10 * DAY_MS;
const CALL = entityId("kept-call");
const REPORT = entityId(`report-of-${CALL}`);
const SUMMONS = entityId("kept-summons");
const REJECTED = entityId("kept-rejected");
const NEED = "Invented need";
const TURNED_DOWN = "An invented need that was turned down";
const THANKS = "Invented thanks, written late";
const STEPS = "role:warden+participants";

function ensure(condition: boolean, message: string): void {
  if (!condition) throw new Error(`retention scenario: ${message}`);
}

const closed = makeEvent({
  type: EVENT.callClosed,
  by: CATO,
  entity: CALL,
  lamport: 12,
  auth: marshal,
  createdAt: CLOSED_AT,
  fields: { outcome: "done" },
});

const onRejected = (type: string, lamport: number, fields = {}) =>
  makeEvent({
    type,
    by: type === EVENT.reportSubmitted ? DARA : BRAN,
    entity: REJECTED,
    lamport,
    visibility: STEPS,
    createdAt: CLOSED_AT,
    fields,
    ...(type === EVENT.reportSubmitted ? {} : { auth: warden }),
  });

const late = makeEvent({
  type: EVENT.reportFeedback,
  by: DARA,
  entity: REPORT,
  lamport: 20,
  visibility: STEPS,
  fields: { helped: "yes", note: THANKS },
});

async function accepted(keep: Keep, events: readonly SignedEvent[]) {
  const outcomes = await keep.push(events);
  const refused = outcomes.filter((outcome) => outcome.status !== "accepted");
  ensure(refused.length === 0, `refused ${JSON.stringify(refused)}`);
}

/** What a reader is served of the Circle, by event id. */
async function served(
  keep: Keep,
  reader = BRAN,
): Promise<Map<string, SignedEvent>> {
  const found = new Map<string, SignedEvent>();
  let cursor: string | null = null;
  for (;;) {
    const page = await keep.pull(CIRCLE, cursor, reader.publicKey);
    for (const input of page.events) {
      const event = parseEvent(input);
      if (event !== null) found.set(event.id, event);
    }
    if (!page.more) return found;
    cursor = page.cursor;
  }
}

/** Whether the Keep's storage still holds the event's payload. */
async function holds(storage: KeepStorage, id: string): Promise<boolean> {
  const stored = await storage.stored(id);
  ensure(stored !== null, `${id} is not filed`);
  return (
    stored !== null && parseEvent(JSON.parse(stored.body))?.payload != null
  );
}

async function filed(storage: KeepStorage): Promise<string> {
  const rows = await storage.page(CIRCLE, 0, Number.MAX_SAFE_INTEGER);
  return rows.map((row) => row.body).join("\n");
}

export async function retentionScenario(
  keep: Keep,
  storage: KeepStorage,
  clock: { now: number },
): Promise<string> {
  await found(keep);
  const call = callOf(CALL);
  const sent = summon(SUMMONS, CALL, ALDA);
  const turnedDown = [
    onRejected(EVENT.reportSubmitted, 3, reportFields(TURNED_DOWN)),
    onRejected(EVENT.reportReviewStarted, 4),
    onRejected(EVENT.reportRejected, 5, { reason: "Invented reason" }),
  ];
  clock.now = CLOSED_AT;
  await accepted(keep, [...dispatchRoles, ...call, sent, closed]);
  await accepted(keep, turnedDown);
  // One hour short of the period, and past the Keep's hourly check.
  clock.now = CLOSED_AT + PERIOD_DAYS * DAY_MS - 60 * 60 * 1000;
  const personal = [call[0], call[3], sent, turnedDown[0]].filter(
    (event) => event !== undefined,
  );
  ensure(personal.length === 4, "the scenario lost an event");
  const [form] = personal;
  const before = await served(keep);
  ensure(
    before.get(form?.id ?? "")?.payload != null,
    "the Warden was not served",
  );
  for (const { id } of personal) {
    ensure(await holds(storage, id), `${id} went early`);
  }
  clock.now = CLOSED_AT + PERIOD_DAYS * DAY_MS;
  const after = new Map([
    ...(await served(keep)),
    ...(await served(keep, CATO)),
  ]);
  for (const { id } of personal) {
    ensure(after.has(id), `${id} is no longer served at all`);
    ensure(after.get(id)?.payload === null, `${id} was served with a payload`);
    ensure(!(await holds(storage, id)), `${id} kept its payload`);
  }
  ensure(after.get(closed.id)?.payload != null, "the closing lost its outcome");
  const dump = await filed(storage);
  ensure(!dump.includes(NEED), "the database still holds the need");
  ensure(!dump.includes(TURNED_DOWN), "the rejected Report is still held");
  const retired = await storage.retired(CIRCLE);
  for (const entity of [CALL, REPORT, SUMMONS, REJECTED]) {
    ensure(retired.includes(entity), `${entity} is not listed as retired`);
  }
  ensure((await keep.retention.sweepAll()) === 0, "a second sweep erased more");
  // Feedback written before the erasure and pushed after it (ADR-036, decision 2).
  await keep.push([late]);
  ensure(!(await filed(storage)).includes(THANKS), "a late payload was filed");
  return `retired ${retired.length} entities; nothing personal left or served`;
}
