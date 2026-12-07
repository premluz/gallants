import {
  createEvent,
  derivePersonaKeys,
  EVENT,
  type Hex,
  personaScopeOf,
  type SignedEvent,
} from "@gallants/protocol";

const ID_BYTES = 16;
// SPEC-007: alias, crafts and area are shown to the member's Circles.
const PROFILE_VISIBILITY = "circle";

/** 128 random bits as hex: entity ids and payload salts (SPEC-003). */
export function randomId(): Hex {
  const bytes = crypto.getRandomValues(new Uint8Array(ID_BYTES));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export interface EventSeed {
  now: number;
  entity: Hex;
  salt: Hex;
  /** One more than the highest clock value seen in the persona's scope (SPEC-003). */
  lamport: number;
  /** The persona's latest profile event, when there is one. */
  parents: Hex[];
}

/**
 * A change to the masked persona's profile: the alias belongs to that persona
 * (SPEC-007); the named one gets its profile when the member gives a real name.
 * Pure: the caller supplies the clock and the random values.
 */
export function profileEvent(
  rootSecret: Hex,
  fields: { readonly [name: string]: string },
  seed: EventSeed,
): SignedEvent {
  const { masked } = derivePersonaKeys(rootSecret);
  return createEvent(
    {
      type: EVENT.profileSet,
      scope: personaScopeOf(masked.publicKey),
      entity: seed.entity,
      auth: null,
      lamport: seed.lamport,
      parents: seed.parents,
      created_at: seed.now,
      visibility: PROFILE_VISIBILITY,
      payload: { fields: { ...fields }, salt: seed.salt },
    },
    masked.secretKey,
  );
}
