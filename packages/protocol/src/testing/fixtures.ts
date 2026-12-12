import type { JsonObject } from "../canonical.ts";
import { membershipEntity } from "../circles/scope.ts";
import { type KeyPair, publicKeyOf, sha256Hex } from "../crypto.ts";
import { createEvent, type SignedEvent } from "../envelope.ts";
import { EVENT } from "../schemas.ts";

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

// Root doubles as the founding key of the test Circle (ADR-020), so grants it signs
// there end the chain as they did before Circles had their own roots.
export const CIRCLE = `circle:${ROOT.publicKey}`;

export function personaScope(person: KeyPair): string {
  return `persona:${person.publicKey}`;
}

export function entityId(label: string): string {
  return sha256Hex(`entity:${label}`).slice(0, SALT_HEX_LENGTH);
}

export function saltFor(label: string): string {
  return sha256Hex(`salt:${label}`).slice(0, SALT_HEX_LENGTH);
}

/** A complete Report payload about an invented person (ADR-021, decision 3). */
export function reportFields(description: string): JsonObject {
  return {
    fields: {
      subject: "other",
      craft: "shopping",
      description,
      place: "4 Invented Lane, Mill End",
      cell: "u3h4g",
      when: "now",
      contact: "An invented neighbour, by the green door",
    },
  };
}

/** A complete Call payload's `fields` for an invented need (ADR-022, decision 2). */
export function callFields(description: string): JsonObject {
  return {
    crafts: "shopping",
    gallants: "1",
    description,
    place: "4 Invented Lane, Mill End",
    cell: "u3h4g",
    when: "now",
    contact: "An invented neighbour, by the green door",
    urgency: "normal",
    sensitive: "no",
  };
}

/** A Summons payload for an invented Call: the redacted summary and a reply time. */
export function summonsFields(call: string, gallant: string): JsonObject {
  return {
    call,
    gallant,
    summary: {
      crafts: "shopping",
      cell: "u3h4g",
      when: "now",
      urgency: "normal",
      sensitive: "no",
    },
    reply_by: 0,
  };
}

/** What a confirmation hands the Gallant (ADR-023, decision 10). */
export function briefFields(): JsonObject {
  return {
    fields: {
      description: "Invented",
      place: "4 Invented Lane, Mill End",
      contact: "An invented neighbour, by the green door",
    },
  };
}

export type EventSpec = {
  type: string;
  by: KeyPair;
  entity: string;
  lamport: number;
  scope?: string;
  auth?: SignedEvent;
  fields?: JsonObject;
  /** Defaults to `circle`. */
  visibility?: string;
  /** Defaults to 0. */
  createdAt?: number;
};

/** A spec whose entity a test fills in once. */
export type KeyedSpec = Omit<EventSpec, "entity">;

/** Builds a signed event with a salt derived from its content, so fixtures are stable. */
export function makeEvent(spec: EventSpec): SignedEvent {
  const fields = spec.fields ?? {};
  const label = [spec.type, spec.entity, spec.lamport, JSON.stringify(fields)];
  if (spec.createdAt !== undefined) label.push(spec.createdAt);
  return createEvent(
    {
      type: spec.type,
      scope: spec.scope ?? CIRCLE,
      entity: spec.entity,
      auth: spec.auth?.id ?? null,
      lamport: spec.lamport,
      parents: [],
      created_at: spec.createdAt ?? 0,
      visibility: spec.visibility ?? "circle",
      payload: { ...fields, salt: saltFor(label.join("|")) },
    },
    spec.by.secretKey,
  );
}

/** A join to the test Circle declaring the named visor, before anything else happens. */
export function namedMember(person: KeyPair, lamport = 0): SignedEvent {
  return makeEvent({
    type: EVENT.membershipJoined,
    by: person,
    entity: membershipEntity(CIRCLE, person.publicKey),
    lamport,
    fields: { visor: "named" },
  });
}

/** Gallant status from the founding key, which needs no vouches (ADR-020, decision 7). */
export function foundingGallant(person: KeyPair, lamport = 0): SignedEvent {
  return makeEvent({
    type: EVENT.roleGranted,
    by: ROOT,
    entity: entityId(`gallant-${person.publicKey}`),
    lamport,
    fields: { grantee: person.publicKey, role: "gallant" },
  });
}

/** The founding key admits a persona who joined, so they stand as a member. */
export function admitted(person: KeyPair, lamport = 1): SignedEvent {
  return makeEvent({
    type: EVENT.membershipAdmitted,
    by: ROOT,
    entity: membershipEntity(CIRCLE, person.publicKey),
    lamport,
    fields: { member: person.publicKey },
  });
}

/** Named members with Gallant status, as a working Circle's role holders need to be. */
export function qualified(...people: KeyPair[]): SignedEvent[] {
  return people.flatMap((person) => [
    namedMember(person),
    foundingGallant(person),
  ]);
}

export { TINY_JPEG, tinyJpeg } from "./jpeg.ts";
export { seededRandom } from "./random.ts";
