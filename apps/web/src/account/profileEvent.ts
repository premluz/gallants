import {
  createEvent,
  derivePersonaKeys,
  EVENT,
  type Hex,
  personaScopeOf,
  type SignedEvent,
} from "@gallants/protocol";

const ID_BYTES = 16;
// SPEC-007's table: alias, crafts and area are shown to the member's Circles,
// availability only to Marshals. Visibility belongs to a whole event, so the two kinds
// of field never share one.
export const PROFILE_VISIBILITY = {
  coatOfArms: "circle",
  availability: "role:marshal",
} as const;
export type ProfileVisibility =
  (typeof PROFILE_VISIBILITY)[keyof typeof PROFILE_VISIBILITY];

export interface ProfileFields {
  fields: { readonly [name: string]: string };
  visibility: ProfileVisibility;
}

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
  { fields, visibility }: ProfileFields,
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
      visibility,
      payload: { fields: { ...fields }, salt: seed.salt },
    },
    masked.secretKey,
  );
}
