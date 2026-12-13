// Role grants and revocations in the Order's scope, signed by its founding key: the
// only key that may grant there (REQ-119, SPEC-013). Pure: the caller gives the clock
// values and the random parts.
import {
  createEvent,
  EVENT,
  type Hex,
  type KeyPair,
  ORDER_SCOPE,
  type Role,
  type SignedEvent,
} from "@gallants/protocol";

const ORDER_VISIBILITY = "order";

/** What makes two events with the same content differ: 128 random bits each. */
export type Seed = { now: number; entity: Hex; salt: Hex };

export type Grant = { grantee: Hex; role: Role; lamport: number };

export function grantEvent(
  key: KeyPair,
  grant: Grant,
  seed: Seed,
): SignedEvent {
  return createEvent(
    {
      type: EVENT.roleGranted,
      scope: ORDER_SCOPE,
      entity: seed.entity,
      auth: null,
      lamport: grant.lamport,
      parents: [],
      created_at: seed.now,
      visibility: ORDER_VISIBILITY,
      payload: { grantee: grant.grantee, role: grant.role, salt: seed.salt },
    },
    key.secretKey,
  );
}

/**
 * Revokes `grant`. The grantee's events with a clock value above `lamport` stop
 * standing, so a value at or below the grant's would revoke nothing it was used for
 * and is refused here.
 */
export function revocationEvent(
  key: KeyPair,
  grant: SignedEvent,
  lamport: number,
  seed: Pick<Seed, "now" | "salt">,
): SignedEvent {
  const { type, scope, author, entity } = grant.header;
  if (type !== EVENT.roleGranted || scope !== ORDER_SCOPE) {
    throw new Error("only a role grant in the Order can be revoked here");
  }
  if (author !== key.publicKey) {
    throw new Error("this founding key did not sign that grant");
  }
  if (lamport <= grant.header.lamport) {
    throw new Error(`the clock value must be above ${grant.header.lamport}`);
  }
  return createEvent(
    {
      type: EVENT.roleRevoked,
      scope: ORDER_SCOPE,
      entity,
      auth: null,
      lamport,
      parents: [],
      created_at: seed.now,
      visibility: ORDER_VISIBILITY,
      payload: { salt: seed.salt },
    },
    key.secretKey,
  );
}
