import { EVENT, type KeyPair, type SignedEvent } from "@gallants/protocol";
import {
  ALDA,
  BRAN,
  CIRCLE,
  DARA,
  entityId,
  makeEvent,
  personaScope,
  qualified,
  ROOT,
} from "@gallants/protocol/testing";

// Invented people from the protocol fixtures: Root founds the Order, Alda is a
// Steward, Bran a Warden whose role is later revoked, Dara a member.
/** Alda and Bran as named members with Gallant status, so their roles work (ADR-020). */
export const roleHolders = qualified(ALDA, BRAN);

export const steward = makeEvent({
  type: EVENT.roleGranted,
  by: ROOT,
  entity: entityId("grant-steward"),
  lamport: 1,
  fields: { grantee: ALDA.publicKey, role: "steward" },
});

export const warden = makeEvent({
  type: EVENT.roleGranted,
  by: ALDA,
  entity: entityId("grant-warden"),
  lamport: 2,
  auth: steward,
  fields: { grantee: BRAN.publicKey, role: "warden" },
});

export const wardenRevoked = makeEvent({
  type: EVENT.roleRevoked,
  by: ALDA,
  entity: warden.header.entity,
  lamport: 3,
  auth: steward,
});

export function report(label: string, lamport: number): SignedEvent {
  return reportBy(DARA, label, lamport);
}

/** A Report by any invented person; anyone may report (FACT-020, Q-003). */
export function reportBy(
  by: KeyPair,
  label: string,
  lamport: number,
): SignedEvent {
  return makeEvent({
    type: EVENT.reportSubmitted,
    by,
    entity: entityId(label),
    lamport,
    fields: { summary: `Invented request ${label}` },
  });
}

export function reviewByBran(
  reportEvent: SignedEvent,
  lamport: number,
): SignedEvent {
  return makeEvent({
    type: EVENT.reportReviewStarted,
    by: BRAN,
    entity: reportEvent.header.entity,
    lamport,
    auth: warden,
  });
}

export function profile(lamport: number, alias: string): SignedEvent {
  return makeEvent({
    type: EVENT.profileSet,
    by: DARA,
    entity: entityId("profile-dara"),
    lamport,
    scope: personaScope(DARA),
    fields: { fields: { alias } },
  });
}

export const SCOPES = [CIRCLE, personaScope(DARA)] as const;
export { CIRCLE, ROOT };
