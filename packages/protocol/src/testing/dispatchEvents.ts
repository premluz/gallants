// Builders for dispatch tests (ADR-023) on the test Circle: Bran is its Warden, Cato
// its Marshal, Alda a named Gallant, Dara a Squire and Edda a masked Gallant.
import type { JsonObject } from "../canonical.ts";
import type { KeyPair } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../schemas.ts";
import { grantRole, joinAs } from "./circleEvents.ts";
import {
  ALDA,
  admitted,
  BRAN,
  CATO,
  callFields,
  DARA,
  EDDA,
  entityId,
  foundingGallant,
  makeEvent,
  qualified,
  ROOT,
  reportFields,
  summonsFields,
} from "./fixtures.ts";

export const SUMMONS_VISIBILITY = "role:marshal+participants";
const REPORT_STEPS = "role:warden+participants";
export const wardenGrant = grantRole(ROOT, BRAN, "warden", 1);
export const marshalGrant = grantRole(ROOT, CATO, "marshal", 1);

export const dispatchFounding: SignedEvent[] = [
  ...qualified(BRAN, CATO, ALDA),
  joinAs(DARA, "named", 0),
  joinAs(EDDA, "masked", 0),
  foundingGallant(EDDA),
  ...[BRAN, CATO, ALDA, DARA, EDDA].map((person) => admitted(person)),
  wardenGrant,
  marshalGrant,
];

/** A Report walked to an open Call, at lamports 2 to 5. */
export function openCall(call: string, fields: JsonObject = {}): SignedEvent[] {
  const report = entityId(`report-of-${call}`);
  const step = (type: string, by: KeyPair, lamport: number, payload = {}) =>
    makeEvent({
      type,
      by,
      entity: report,
      lamport,
      visibility: REPORT_STEPS,
      fields: payload,
      ...(by === BRAN ? { auth: wardenGrant } : {}),
    });
  return [
    step(EVENT.reportSubmitted, DARA, 2, reportFields("Invented need")),
    step(EVENT.reportReviewStarted, BRAN, 3),
    step(EVENT.reportQualified, BRAN, 4, { call }),
    makeEvent({
      type: EVENT.callOpened,
      by: BRAN,
      entity: call,
      lamport: 5,
      auth: wardenGrant,
      visibility: "role:warden+role:marshal",
      fields: {
        report,
        fields: { ...callFields("Invented need"), ...fields },
      },
    }),
  ];
}

type Step = {
  type: string;
  lamport: number;
  by?: KeyPair;
  fields?: JsonObject;
};

/** A step on a Summons; the Marshal's unless `by` names the Gallant. */
export function onSummons(summons: string, step: Step): SignedEvent {
  const by = step.by ?? CATO;
  return makeEvent({
    type: step.type,
    by,
    entity: summons,
    lamport: step.lamport,
    visibility: SUMMONS_VISIBILITY,
    fields: step.fields ?? {},
    ...(by === CATO ? { auth: marshalGrant } : {}),
  });
}

export function summon(
  summons: string,
  call: string,
  gallant: KeyPair,
  lamport = 6,
): SignedEvent {
  return onSummons(summons, {
    type: EVENT.summonsSent,
    lamport,
    fields: summonsFields(call, gallant.publicKey),
  });
}

export function recordDeed(
  deed: string,
  summons: string,
  gallant: KeyPair,
  lamport: number,
): SignedEvent {
  return makeEvent({
    type: EVENT.deedRecorded,
    by: CATO,
    entity: deed,
    lamport,
    auth: marshalGrant,
    fields: { summons, gallant: gallant.publicKey },
  });
}
