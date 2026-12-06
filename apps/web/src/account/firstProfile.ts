import {
  createEvent,
  derivePersonaKeys,
  EVENT,
  type Hex,
  personaScopeOf,
  type SignedEvent,
} from "@gallants/protocol";
import { type RegistrationInput, registrationFields } from "./profileFields.ts";

const ID_BYTES = 16;
const FIRST_LAMPORT = 1;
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
}

/**
 * The alias belongs to the masked persona (SPEC-007); the named persona gets its
 * profile when the member chooses to give a real name. Pure: the caller supplies the
 * clock and the random values.
 */
export function firstProfileEvent(
  rootSecret: Hex,
  input: RegistrationInput,
  seed: EventSeed,
): SignedEvent {
  const { masked } = derivePersonaKeys(rootSecret);
  return createEvent(
    {
      type: EVENT.profileSet,
      scope: personaScopeOf(masked.publicKey),
      entity: seed.entity,
      auth: null,
      lamport: FIRST_LAMPORT,
      parents: [],
      created_at: seed.now,
      visibility: PROFILE_VISIBILITY,
      payload: { fields: registrationFields(input), salt: seed.salt },
    },
    masked.secretKey,
  );
}
