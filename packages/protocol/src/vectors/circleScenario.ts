// The Circle part of the reference scenario (ADR-020): recognition, the Charter,
// joining and admitting, vouches, and a Gallant grant with and without enough of them.
import { membershipEntity } from "../circles/scope.ts";
import type { KeyPair } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import { ORDER_SCOPE } from "../reducers/skills.ts";
import { EVENT } from "../schemas.ts";
import {
  ALDA,
  admitted,
  BRAN,
  CATO,
  CIRCLE,
  DARA,
  EDDA,
  entityId,
  makeEvent,
  namedMember,
  ROOT,
} from "../testing/fixtures.ts";

/** Alda as a Seneschal of the Order, who may recognize Circles and list crafts. */
export function seneschalGrant(): SignedEvent {
  return makeEvent({
    type: EVENT.roleGranted,
    by: ROOT,
    entity: entityId("grant-seneschal"),
    lamport: 1,
    scope: ORDER_SCOPE,
    fields: { grantee: ALDA.publicKey, role: "seneschal" },
  });
}

const membership = (person: KeyPair) =>
  membershipEntity(CIRCLE, person.publicKey);

function join(person: KeyPair, visor: string, lamport: number): SignedEvent {
  return makeEvent({
    type: EVENT.membershipJoined,
    by: person,
    entity: membership(person),
    lamport,
    fields: { visor },
  });
}

function gallantGrant(to: KeyPair, steward: SignedEvent): SignedEvent {
  return makeEvent({
    type: EVENT.roleGranted,
    by: ALDA,
    entity: entityId(`grant-gallant-${to.publicKey}`),
    lamport: 5,
    auth: steward,
    fields: { grantee: to.publicKey, role: "gallant" },
  });
}

function vouch(by: KeyPair, auth: SignedEvent, member: KeyPair): SignedEvent {
  return makeEvent({
    type: EVENT.vouchGiven,
    by,
    entity: entityId(`vouch-${by.publicKey}-${member.publicKey}`),
    lamport: 3,
    auth,
    fields: { member: member.publicKey },
  });
}

/**
 * Edda asks to join a Circle that admits by request and Alda admits her; Bran and Cato
 * vouch for her, so her Gallant grant stands. Dara has one vouch, so hers does not.
 */
export function circleEvents(roles: {
  seneschal: SignedEvent;
  steward: SignedEvent;
  warden: SignedEvent;
  marshal: SignedEvent;
}): SignedEvent[] {
  const { seneschal, steward, warden, marshal } = roles;
  return [
    // Dara stands as a member, so the Marshal may summon her (ADR-023, decision 8).
    namedMember(DARA),
    admitted(DARA),
    makeEvent({
      type: EVENT.circleRecognized,
      by: ALDA,
      entity: entityId("recognition-1"),
      lamport: 2,
      scope: ORDER_SCOPE,
      auth: seneschal,
      fields: { circle: ROOT.publicKey, kind: "chapter" },
    }),
    makeEvent({
      type: EVENT.charterSet,
      by: ALDA,
      entity: entityId("charter"),
      lamport: 2,
      auth: steward,
      fields: { fields: { name: "Chapter of the Mill", join: "request" } },
    }),
    join(EDDA, "masked", 3),
    makeEvent({
      type: EVENT.membershipAdmitted,
      by: ALDA,
      entity: membership(EDDA),
      lamport: 4,
      auth: steward,
      fields: { member: EDDA.publicKey },
    }),
    vouch(BRAN, warden, EDDA),
    vouch(CATO, marshal, EDDA),
    vouch(CATO, marshal, DARA),
    gallantGrant(EDDA, steward),
    gallantGrant(DARA, steward),
  ];
}
