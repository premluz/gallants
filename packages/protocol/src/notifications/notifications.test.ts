// TASK-069: notifications raised from events (ADR-029, decisions 1 to 3), on the test
// Circle where Bran is Warden, Cato Marshal and Alda, Dara and Edda members.
import { expect, test } from "vitest";
import { EVENT } from "../schemas.ts";
import { onPost, published } from "../testing/chronicleEvents.ts";
import { grantRole, revoke } from "../testing/circleEvents.ts";
import {
  dispatchFounding,
  onSummons,
  openCall,
} from "../testing/dispatchEvents.ts";
import {
  ALDA,
  BRAN,
  briefFields,
  CATO,
  DARA,
  EDDA,
  entityId,
  ROOT,
  summonsFields,
} from "../testing/fixtures.ts";
import { sanction } from "../testing/moderationEvents.ts";
import { NOW, notify, typesOf } from "../testing/notifications.ts";

const CALL = entityId("a-call");
const SUMMONS = entityId("a-summons");
const REPLY_BY = 10_000_000;
const sent = onSummons(SUMMONS, {
  type: EVENT.summonsSent,
  lamport: 6,
  fields: { ...summonsFields(CALL, ALDA.publicKey), reply_by: REPLY_BY },
});
const withSummons = [...dispatchFounding, ...openCall(CALL), sent];

test("a new Report reaches the Warden and its steps reach the reporter", () => {
  const log = [...dispatchFounding, ...openCall(CALL)];
  expect(typesOf(notify(log, BRAN))).toEqual(["report_new"]);
  expect(typesOf(notify(log, DARA))).toEqual([
    "report_status",
    "report_status",
  ]);
  expect(typesOf(notify(log, EDDA))).toEqual([]);
});

test("a Summons reaches only its Gallant, then its confirmation", () => {
  expect(typesOf(notify(withSummons, ALDA))).toEqual(["summons"]);
  expect(typesOf(notify(withSummons, EDDA))).toEqual([]);
  const confirmed = [
    ...withSummons,
    onSummons(SUMMONS, { type: EVENT.summonsAccepted, lamport: 7, by: ALDA }),
    onSummons(SUMMONS, {
      type: EVENT.summonsConfirmed,
      lamport: 8,
      fields: briefFields(),
    }),
  ];
  expect(typesOf(notify(confirmed, ALDA))).toEqual([
    "summons",
    "summons_confirmed",
  ]);
});

test("each notification has one key, stable from one derivation to the next", () => {
  const keys = notify(withSummons, ALDA).map((n) => n.key);
  expect(new Set(keys).size).toBe(keys.length);
  expect(notify(withSummons, ALDA).map((n) => n.key)).toEqual(keys);
});

test("on a first pull only what still calls for action is raised", () => {
  const all = () => true;
  expect(typesOf(notify(withSummons, BRAN, NOW, all))).toEqual([]);
  expect(typesOf(notify(withSummons, ALDA, NOW, all))).toEqual(["summons"]);
  expect(typesOf(notify(withSummons, ALDA, REPLY_BY, all))).toEqual([]);
});

test("urgent pinned news reaches members; a plain pin does not", () => {
  const pin = (urgent: boolean) =>
    onPost(EVENT.postPinned, CATO, 9, { pinned: true, urgent });
  const post = published(CATO, 8, "news");
  const plain = [...dispatchFounding, post, pin(false)];
  const urgent = [...dispatchFounding, post, pin(true)];
  expect(typesOf(notify(plain, EDDA))).toEqual([]);
  expect(typesOf(notify(urgent, EDDA))).toEqual(["news_urgent"]);
  expect(typesOf(notify(urgent, CATO))).toEqual([]);
});

test("a role granted and revoked, and a sanction, reach the member", () => {
  const herald = grantRole(ROOT, EDDA, "herald", 9);
  const log = [...dispatchFounding, herald, revoke(ROOT, herald, 10)];
  expect(typesOf(notify(log, EDDA))).toEqual(["role", "role"]);
  expect(typesOf(notify(log, DARA))).toEqual([]);
  expect(typesOf(notify(dispatchFounding, EDDA, NOW, () => false))).toEqual([
    "membership",
    "role",
  ]);
  const warned = [...dispatchFounding, sanction(EDDA, "warning", 9)];
  expect(typesOf(notify(warned, EDDA))).toEqual(["sanction"]);
});
