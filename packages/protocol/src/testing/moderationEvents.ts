// Builders for moderation tests (ADR-028), on the test Circle whose founding key is
// ROOT's. ALDA and EDDA steward, DARA wards, BRAN is a Gallant, CATO a Squire.
import type { JsonObject } from "../canonical.ts";
import type { KeyPair } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import {
  APPEAL_AUDIENCE,
  FLAG_AUDIENCE,
  REMOVAL_AUDIENCE,
  SANCTION_AUDIENCE,
} from "../moderation/forms.ts";
import { grantRole } from "./circleEvents.ts";
import { ALDA, DARA, EDDA, entityId, makeEvent, ROOT } from "./fixtures.ts";
import { CIRCLE_LOG, STEWARD } from "./questEvents.ts";

export const WARDEN = grantRole(ALDA, DARA, "warden", 2, STEWARD);
export const SECOND_STEWARD = grantRole(ROOT, EDDA, "steward", 1);
export const MODERATION_LOG: readonly SignedEvent[] = [
  ...CIRCLE_LOG,
  WARDEN,
  SECOND_STEWARD,
];

export type Extra = {
  auth?: SignedEvent;
  visibility?: string;
  createdAt?: number;
  scope?: string;
};

export function flag(
  by: KeyPair,
  target: string,
  lamport: number,
  extra: Extra = {},
): SignedEvent {
  return makeEvent({
    type: EVENT.flagRaised,
    by,
    entity: entityId(`flag-${by.publicKey}-${lamport}`),
    lamport,
    fields: { target, reason: "harm" },
    visibility: FLAG_AUDIENCE,
    ...extra,
  });
}

export function dismissal(
  flags: readonly SignedEvent[],
  lamport: number,
  extra: Extra = { auth: WARDEN },
  by: KeyPair = DARA,
): SignedEvent {
  return makeEvent({
    type: EVENT.flagDismissed,
    by,
    entity: entityId(`dismissal-${lamport}`),
    lamport,
    fields: { flags: flags.map((f) => f.id), reason: "Invented: no harm" },
    visibility: FLAG_AUDIENCE,
    ...extra,
  });
}

export function removal(
  target: SignedEvent,
  lamport: number,
  extra: Extra = { auth: WARDEN },
  by: KeyPair = DARA,
  flags: readonly SignedEvent[] = [],
): SignedEvent {
  return makeEvent({
    type: EVENT.contentRemoved,
    by,
    entity: entityId(`removal-${target.id}`),
    lamport,
    fields: {
      target: target.id,
      reason: "Invented: off topic",
      flags: flags.map((f) => f.id),
    },
    visibility: REMOVAL_AUDIENCE,
    ...extra,
  });
}

export function sanction(
  member: KeyPair,
  kind: "warning" | "suspension" | "expulsion",
  lamport: number,
  fields: JsonObject = {},
  extra: Extra = { auth: WARDEN },
  by: KeyPair = DARA,
): SignedEvent {
  return makeEvent({
    type: EVENT.sanctionImposed,
    by,
    entity: entityId(`sanction-${member.publicKey}-${lamport}`),
    lamport,
    fields: {
      member: member.publicKey,
      kind,
      reason: "Invented",
      flags: [],
      ...fields,
    },
    visibility: SANCTION_AUDIENCE,
    ...extra,
  });
}

/** A suspension until `until`, by the Warden. */
export function suspension(
  member: KeyPair,
  lamport: number,
  until: number,
): SignedEvent {
  return sanction(member, "suspension", lamport, { until });
}

export function appeal(
  by: KeyPair,
  of: SignedEvent,
  lamport: number,
  extra: Extra = {},
): SignedEvent {
  return makeEvent({
    type: EVENT.sanctionAppealed,
    by,
    entity: of.header.entity,
    lamport,
    fields: { sanction: of.id, text: "Invented: it was a misunderstanding" },
    visibility: APPEAL_AUDIENCE,
    ...extra,
  });
}

export function review(
  by: KeyPair,
  auth: SignedEvent,
  of: SignedEvent,
  lamport: number,
  upheld: boolean,
): SignedEvent {
  return makeEvent({
    type: EVENT.sanctionReviewed,
    by,
    auth,
    entity: of.header.entity,
    lamport,
    fields: { sanction: of.id, upheld, reason: "Invented" },
    visibility: SANCTION_AUDIENCE,
  });
}
