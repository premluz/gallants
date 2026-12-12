// TASK-069: the notifications a clock raises (ADR-029, decision 2): a Summons about to
// expire, a Call nobody took, and a Muster's reminders. Everyone here is invented.
import { expect, test } from "vitest";
import { EVENT } from "../schemas.ts";
import {
  dispatchFounding,
  onSummons,
  openCall,
} from "../testing/dispatchEvents.ts";
import {
  ALDA,
  BRAN,
  CATO,
  DARA,
  entityId,
  summonsFields,
} from "../testing/fixtures.ts";
import { notify, typesOf } from "../testing/notifications.ts";
import {
  answered,
  CIRCLE_LOG,
  gallantGrant,
  MUSTER,
  on,
  publishedMuster,
} from "../testing/questEvents.ts";
import { CALL_WAIT_MS, MUSTER_LEADS_MS, SUMMONS_WARNING_MS } from "./table.ts";

const CALL = entityId("a-call");
const SUMMONS = entityId("a-summons");
const REPLY_BY = 10_000_000;
const HOUR_MS = 3_600_000;
const STARTS = 100 * HOUR_MS;

const sent = onSummons(SUMMONS, {
  type: EVENT.summonsSent,
  lamport: 6,
  fields: { ...summonsFields(CALL, ALDA.publicKey), reply_by: REPLY_BY },
});
const accepted = onSummons(SUMMONS, {
  type: EVENT.summonsAccepted,
  lamport: 7,
  by: ALDA,
});
const called = [...dispatchFounding, ...openCall(CALL)];

const clocked = (types: string[]) =>
  types.filter((type) =>
    ["summons_expiring", "call_waiting", "muster_reminder"].includes(type),
  );

test("a Summons warns its Gallant before it expires, until answered", () => {
  const log = [...called, sent];
  const warning = REPLY_BY - SUMMONS_WARNING_MS;
  const at = (now: number) => clocked(typesOf(notify(log, ALDA, now)));
  expect(at(warning - 1)).toEqual([]);
  expect(at(warning)).toEqual(["summons_expiring"]);
  expect(at(REPLY_BY)).toEqual([]);
  const answered = [...log, accepted];
  expect(clocked(typesOf(notify(answered, ALDA, warning)))).toEqual([]);
});

test("a Call nobody took waits for its Marshals only", () => {
  const at = (now: number, who = CATO, log = called) =>
    clocked(typesOf(notify(log, who, now)));
  expect(at(CALL_WAIT_MS - 1)).toEqual([]);
  expect(at(CALL_WAIT_MS)).toEqual(["call_waiting"]);
  expect(at(CALL_WAIT_MS, BRAN)).toEqual([]);
  expect(at(CALL_WAIT_MS, CATO, [...called, sent, accepted])).toEqual([]);
});

test("a Muster reminds those going once per lead, never once cancelled", () => {
  const muster = [
    ...CIRCLE_LOG,
    ...publishedMuster({ starts: STARTS }),
    answered(DARA, 4, "going"),
  ];
  const [day, hour] = MUSTER_LEADS_MS;
  if (day === undefined || hour === undefined) throw new Error("two leads");
  const keys = (now: number, log = muster) =>
    notify(log, DARA, now)
      .filter((n) => n.type === "muster_reminder")
      .map((n) => n.key);
  expect(keys(STARTS - day - 1)).toEqual([]);
  expect(keys(STARTS - day)).toHaveLength(1);
  expect(new Set(keys(STARTS - hour)).size).toBe(2);
  expect(keys(STARTS)).toEqual([]);
  const cancel = on(
    EVENT.musterCancelled,
    BRAN,
    5,
    {},
    { entity: MUSTER, auth: gallantGrant(BRAN) },
  );
  expect(keys(STARTS - hour, [...muster, cancel])).toEqual([]);
});
