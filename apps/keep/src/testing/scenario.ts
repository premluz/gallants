import {
  EVENT,
  type KeyPair,
  membershipEntity,
  ORDER_SCOPE,
  type SignedEvent,
} from "@gallants/protocol";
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
  reportFields,
} from "@gallants/protocol/testing";

// Invented people from the protocol fixtures: Root founds the Order, Alda is a
// Steward, Bran a Warden whose role is later revoked, Dara a member.
/** Alda as a Seneschal, who may recognize Circles. */
export const seneschal = makeEvent({
  type: EVENT.roleGranted,
  by: ROOT,
  entity: entityId("grant-seneschal"),
  lamport: 1,
  scope: ORDER_SCOPE,
  fields: { grantee: ALDA.publicKey, role: "seneschal" },
});

/** A named join to the test Circle; its door is open, so the joiner is a member. */
export function member(person: KeyPair, lamport = 2): SignedEvent {
  return makeEvent({
    type: EVENT.membershipJoined,
    by: person,
    entity: membershipEntity(CIRCLE, person.publicKey),
    lamport,
    fields: { visor: "named" },
  });
}

/**
 * What a Keep must hold before it accepts anything in the test Circle: a Seneschal's
 * recognition (ADR-020, decision 2), an open door, and Dara as a member, so a device
 * of Dara's may read the Circle. The Order's events come first.
 */
export const founding: readonly SignedEvent[] = [
  seneschal,
  makeEvent({
    type: EVENT.circleRecognized,
    by: ALDA,
    entity: entityId("recognition"),
    lamport: 2,
    scope: ORDER_SCOPE,
    auth: seneschal,
    fields: { circle: ROOT.publicKey, kind: "chapter" },
  }),
  makeEvent({
    type: EVENT.charterSet,
    by: ROOT,
    entity: entityId("charter"),
    lamport: 1,
    fields: { fields: { join: "open" } },
  }),
  member(DARA),
];

/** How many of the founding events are in the Circle itself. */
export const FOUNDING_IN_CIRCLE = founding.filter(
  (event) => event.header.scope === CIRCLE,
).length;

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

/** The Steward and Warden grants with their holders qualified, as a working Circle has. */
export const roles: readonly SignedEvent[] = [...roleHolders, steward, warden];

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
    fields: reportFields(`Invented request ${label}`),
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
