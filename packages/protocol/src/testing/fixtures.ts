import type { JsonObject } from "../canonical.ts";
import { type KeyPair, publicKeyOf, sha256Hex } from "../crypto.ts";
import { createEvent, type SignedEvent } from "../envelope.ts";

const SECRET_KEY_BYTES = 32;
const SALT_HEX_LENGTH = 32;

function keyFromByte(byte: string): KeyPair {
  const secretKey = byte.repeat(SECRET_KEY_BYTES);
  return { secretKey, publicKey: publicKeyOf(secretKey) };
}

// Invented personas. The names exist only to make tests readable.
export const ROOT = keyFromByte("01");
export const ALDA = keyFromByte("02");
export const BRAN = keyFromByte("03");
export const CATO = keyFromByte("04");
export const DARA = keyFromByte("05");
export const EDDA = keyFromByte("06");

export const PEOPLE: readonly KeyPair[] = [ROOT, ALDA, BRAN, CATO, DARA, EDDA];

export const CIRCLE = `circle:${"c1".repeat(16)}`;

export function personaScope(person: KeyPair): string {
  return `persona:${person.publicKey}`;
}

export function entityId(label: string): string {
  return sha256Hex(`entity:${label}`).slice(0, SALT_HEX_LENGTH);
}

export function saltFor(label: string): string {
  return sha256Hex(`salt:${label}`).slice(0, SALT_HEX_LENGTH);
}

export type EventSpec = {
  type: string;
  by: KeyPair;
  entity: string;
  lamport: number;
  scope?: string;
  auth?: SignedEvent;
  fields?: JsonObject;
};

/** Builds a signed event with a salt derived from its content, so fixtures are stable. */
export function makeEvent(spec: EventSpec): SignedEvent {
  const fields = spec.fields ?? {};
  const label = [spec.type, spec.entity, spec.lamport, JSON.stringify(fields)];
  return createEvent(
    {
      type: spec.type,
      scope: spec.scope ?? CIRCLE,
      entity: spec.entity,
      auth: spec.auth?.id ?? null,
      lamport: spec.lamport,
      parents: [],
      created_at: 0,
      visibility: "circle",
      payload: { ...fields, salt: saltFor(label.join("|")) },
    },
    spec.by.secretKey,
  );
}

export { seededRandom } from "./random.ts";
