// A working Circle to begin each TEST-003 set from: without it, random events seldom
// build one. Every step is pinned where it must meet another in order.
import fc from "fast-check";
import type { JsonObject } from "../canonical.ts";
import type { KeyPair } from "../crypto.ts";
import { EVENT } from "../schemas.ts";
import {
  ALDA,
  BRAN,
  briefFields,
  CATO,
  callFields,
  DARA,
  entityId,
  ROOT,
  reportFields,
  summonsFields,
} from "./fixtures.ts";
import { ENTITIES, type Plan, plan } from "./plan.ts";

function forced(type: string, by: KeyPair, payload: JsonObject) {
  return plan.map((step) => ({
    ...step,
    type,
    by,
    payload,
    citesGrant: true,
    redactsEarlier: false,
  }));
}

const [CALL_REPORT, CALL] = [ENTITIES[0] ?? "", ENTITIES[1] ?? ""];
const SUMMONS = ENTITIES[2] ?? "";
const DEED = entityId("deed");
const POST = entityId("post");
/** Pins a step's clock and entity, so a qualification and its Call can meet. */
const at =
  (lamport: number, entity = CALL_REPORT) =>
  (step: Plan) => ({ ...step, lamport, entity });

function grantOf(role: string, by: KeyPair, to: KeyPair) {
  return forced(EVENT.roleGranted, by, { grantee: to.publicKey, role });
}

export const founding = fc.tuple(
  grantOf("steward", ROOT, ALDA),
  grantOf("warden", ALDA, BRAN),
  grantOf("marshal", ALDA, CATO),
  forced(EVENT.reportSubmitted, DARA, reportFields("Invented")),
  forced(EVENT.reportReviewStarted, BRAN, {}),
  forced(EVENT.reportWithdrawn, DARA, {}),
  // One Report walked to a Call, its steps pinned so they can meet in order.
  forced(EVENT.reportSubmitted, DARA, reportFields("Invented")).map(at(4)),
  forced(EVENT.reportReviewStarted, BRAN, {}).map(at(5)),
  forced(EVENT.reportAssessed, BRAN, { fields: { urgency: "high" } }).map(
    at(6),
  ),
  forced(EVENT.reportQualified, BRAN, { call: CALL }).map(at(7)),
  forced(EVENT.callOpened, BRAN, {
    report: CALL_REPORT,
    fields: callFields("Invented"),
  }).map(at(7, CALL)),
  // One Summons to that Call walked to a recorded Deed, and the Call closed.
  forced(EVENT.summonsSent, CATO, summonsFields(CALL, ALDA.publicKey)).map(
    at(9, SUMMONS),
  ),
  forced(EVENT.summonsAccepted, ALDA, {}).map(at(10, SUMMONS)),
  forced(EVENT.summonsConfirmed, CATO, briefFields()).map(at(11, SUMMONS)),
  forced(EVENT.summonsDone, ALDA, {}).map(at(12, SUMMONS)),
  forced(EVENT.deedRecorded, CATO, {
    summons: SUMMONS,
    gallant: ALDA.publicKey,
  }).map(at(13, DEED)),
  forced(EVENT.callClosed, CATO, { outcome: "done" }).map(at(14, CALL)),
  forced(EVENT.profileSet, BRAN, { fields: { alias: "Bran" } }).map((step) => ({
    ...step,
    ownScope: false,
  })),
  grantOf("seneschal", ROOT, DARA),
  forced(EVENT.skillSet, DARA, { skill: "carpentry", fields: { label: "" } }),
  forced(EVENT.charterSet, ROOT, { fields: { join: "open" } }),
  forced(EVENT.circleRecognized, DARA, {
    circle: ROOT.publicKey,
    kind: "chapter",
  }),
  // A Steward's news, a Warden's comment and a Marshal's reaction on it (ADR-025).
  forced(EVENT.postPublished, ALDA, {
    kind: "news",
    body: "Invented",
    media: [],
  }).map(at(3, POST)),
  forced(EVENT.commentAdded, BRAN, { body: "Invented" }).map(at(5, POST)),
  forced(EVENT.reactionSet, CATO, { reaction: "thanks" }).map(at(5, POST)),
);
