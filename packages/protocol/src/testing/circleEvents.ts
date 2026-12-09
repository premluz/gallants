// Small builders for Circle tests (ADR-020), on the test Circle whose founding key is
// ROOT's. Every event is signed by the invented people of the fixtures.

import type { JsonObject } from "../canonical.ts";
import { membershipEntity } from "../circles/scope.ts";
import type { KeyPair } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../schemas.ts";
import { CIRCLE, entityId, makeEvent } from "./fixtures.ts";

const entityOf = (person: KeyPair) =>
  membershipEntity(CIRCLE, person.publicKey);

export function joinAs(
  person: KeyPair,
  visor: "named" | "masked",
  lamport: number,
  extra: JsonObject = {},
): SignedEvent {
  return makeEvent({
    type: EVENT.membershipJoined,
    by: person,
    entity: entityOf(person),
    lamport,
    fields: { visor, ...extra },
  });
}

/** `admitted` or `removed`, by a Steward citing `auth`. */
export function stewardStep(
  type: string,
  by: KeyPair,
  member: KeyPair,
  lamport: number,
  auth: SignedEvent,
): SignedEvent {
  return makeEvent({
    type,
    by,
    entity: entityOf(member),
    lamport,
    auth,
    fields: { member: member.publicKey },
  });
}

export function leave(person: KeyPair, lamport: number): SignedEvent {
  return makeEvent({
    type: EVENT.membershipLeft,
    by: person,
    entity: entityOf(person),
    lamport,
  });
}

export function grantRole(
  by: KeyPair,
  to: KeyPair,
  role: string,
  lamport: number,
  auth?: SignedEvent,
): SignedEvent {
  return makeEvent({
    type: EVENT.roleGranted,
    by,
    entity: entityId(`${role}-${to.publicKey}-${lamport}`),
    lamport,
    fields: { grantee: to.publicKey, role },
    ...(auth === undefined ? {} : { auth }),
  });
}

export function charter(
  by: KeyPair,
  fields: Record<string, string>,
  lamport: number,
  auth?: SignedEvent,
): SignedEvent {
  return makeEvent({
    type: EVENT.charterSet,
    by,
    entity: entityId("charter"),
    lamport,
    fields: { fields },
    ...(auth === undefined ? {} : { auth }),
  });
}

export function vouchFor(
  by: KeyPair,
  member: KeyPair,
  lamport: number,
  auth: SignedEvent,
): SignedEvent {
  return makeEvent({
    type: EVENT.vouchGiven,
    by,
    entity: entityId(`vouch-${by.publicKey}-${member.publicKey}`),
    lamport,
    auth,
    fields: { member: member.publicKey },
  });
}

export function revoke(
  by: KeyPair,
  grant: SignedEvent,
  lamport: number,
  auth?: SignedEvent,
): SignedEvent {
  return makeEvent({
    type: EVENT.roleRevoked,
    by,
    entity: grant.header.entity,
    lamport,
    ...(auth === undefined ? {} : { auth }),
  });
}
