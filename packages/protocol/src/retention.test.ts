// ADR-034 and ADR-036: what falls due, by the Charter's period and a node's clock.
import { expect, test } from "vitest";
import type { SignedEvent } from "./envelope.ts";
import { reduceEvents } from "./reduce.ts";
import { dueEntities, retentionDaysOf } from "./retention.ts";
import { EVENT } from "./schemas.ts";
import {
  dispatchFounding,
  marshalGrant,
  openCall,
  summon,
  wardenGrant,
} from "./testing/dispatchEvents.ts";
import {
  ALDA,
  BRAN,
  CATO,
  DARA,
  entityId,
  makeEvent,
  ROOT,
  reportFields,
} from "./testing/fixtures.ts";

const DAY = 86_400_000;
const CLOSED_AT = 10 * DAY;
const CALL = entityId("r-call");
const REPORT = entityId(`report-of-${CALL}`);
const SUMMONS = entityId("r-summons");
const OTHER = entityId("r-other");
const STEPS = "role:warden+participants";

const closed = makeEvent({
  type: EVENT.callClosed,
  by: CATO,
  entity: CALL,
  lamport: 9,
  auth: marshalGrant,
  createdAt: CLOSED_AT,
  fields: { outcome: "done" },
});
const helpDone = [...openCall(CALL), summon(SUMMONS, CALL, ALDA), closed];

const onOther = (type: string, lamport: number, fields = {}, at = 0) =>
  makeEvent({
    type,
    by: type === EVENT.reportSubmitted ? DARA : BRAN,
    entity: OTHER,
    lamport,
    visibility: STEPS,
    createdAt: at,
    fields,
    ...(type === EVENT.reportSubmitted ? {} : { auth: wardenGrant }),
  });
const inReview = [
  onOther(EVENT.reportSubmitted, 2, reportFields("Another invented need")),
  onOther(EVENT.reportReviewStarted, 3),
];

function due(events: readonly SignedEvent[], now: number): string[] {
  const all = [...dispatchFounding, ...events];
  return dueEntities(all, reduceEvents(all, ROOT.publicKey), now);
}

test("the Charter's period holds within its bounds, else 90 days", () => {
  expect(retentionDaysOf({})).toBe(90);
  expect(retentionDaysOf({ retention_days: "30" })).toBe(30);
  expect(retentionDaysOf({ retention_days: "365" })).toBe(365);
  for (const bad of ["29", "366", "0", "45.5", "sixty", ""]) {
    expect(retentionDaysOf({ retention_days: bad })).toBe(90);
  }
});

test("a closed Call falls due with its Report and Summonses, not a day early", () => {
  expect(due(helpDone, CLOSED_AT + 90 * DAY - 1)).toEqual([]);
  expect(due(helpDone, CLOSED_AT + 90 * DAY)).toEqual(
    [CALL, REPORT, SUMMONS].sort(),
  );
  expect(due(helpDone.slice(0, -1), CLOSED_AT + 400 * DAY)).toEqual([]);
});

test("a Steward's period moves the date", () => {
  const charter = makeEvent({
    type: EVENT.charterSet,
    by: ROOT,
    entity: entityId("r-charter"),
    lamport: 2,
    fields: { fields: { retention_days: "30" } },
  });
  expect(due([charter, ...helpDone], CLOSED_AT + 30 * DAY)).toHaveLength(3);
});

test("a Call closed by someone with no right to is not due", () => {
  const forged = makeEvent({
    type: EVENT.callClosed,
    by: DARA,
    entity: CALL,
    lamport: 9,
    createdAt: CLOSED_AT,
    fields: { outcome: "done" },
  });
  const events = [...helpDone.slice(0, -1), forged];
  expect(due(events, CLOSED_AT + 400 * DAY)).toEqual([]);
});

test("a rejected Report falls due from its decision; one in review never", () => {
  const rejected = onOther(
    EVENT.reportRejected,
    4,
    { reason: "Invented reason" },
    CLOSED_AT,
  );
  expect(due(inReview, 1_000 * DAY)).toEqual([]);
  expect(due([...inReview, rejected], CLOSED_AT + 90 * DAY - 1)).toEqual([]);
  expect(due([...inReview, rejected], CLOSED_AT + 90 * DAY)).toEqual([OTHER]);
});

test("a merged Report follows the Report it was merged into", () => {
  const merged = onOther(EVENT.reportMerged, 4, { into: REPORT });
  const events = [...inReview, merged, ...helpDone];
  expect(due(events, CLOSED_AT + 90 * DAY - 1)).toEqual([]);
  expect(due(events, CLOSED_AT + 90 * DAY)).toContain(OTHER);
});
