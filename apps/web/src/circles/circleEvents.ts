// The signed events and codes a device makes for Circles (ADR-020). Pure: the caller
// supplies keys, clock values and random ids.
import {
  type CircleKind,
  circleScopeOf,
  createEvent,
  EVENT,
  type Hex,
  type Invite,
  isHex256,
  type JoinMode,
  type JsonObject,
  type KeyPair,
  membershipEntity,
  parseInvite,
  publicKeyOf,
  type SignedEvent,
} from "@gallants/protocol";

/** What happens in a Circle is for its members (SPEC-003) unless the event says who. */
const VISIBILITY = "circle";
const CIRCLE_CODE = /^(chapter|fellowship):([0-9a-f]{64})$/;

export type Seed = { now: number; lamport: number; entity: Hex; salt: Hex };

export function circleEvent(
  by: KeyPair,
  scope: string,
  what: { type: string; auth: Hex | null; visibility?: string },
  payload: JsonObject,
  seed: Seed,
): SignedEvent {
  return createEvent(
    {
      type: what.type,
      scope,
      entity: seed.entity,
      auth: what.auth,
      lamport: seed.lamport,
      parents: [],
      created_at: seed.now,
      visibility: what.visibility ?? VISIBILITY,
      payload: { ...payload, salt: seed.salt },
    },
    by.secretKey,
  );
}

export type Founding = {
  kind: CircleKind;
  name: string;
  description: string;
  join: JoinMode;
  /** Named persona keys of the other founding Stewards (REQ-111). */
  coFounders: Hex[];
};

/**
 * The founding key signs the Charter and the founding Stewards' Steward and Gallant
 * grants, and admits the founder; the caller then forgets it (decision 3). The founder
 * joins with the named visor, which a Steward needs (decision 8).
 */
export function foundingEvents(
  founding: Founding,
  keys: { founding: KeyPair; founder: KeyPair },
  fresh: { now: number; id: () => Hex },
): SignedEvent[] {
  const scope = circleScopeOf(keys.founding.publicKey);
  const seed = (lamport: number, entity = fresh.id()): Seed => ({
    now: fresh.now,
    lamport,
    entity,
    salt: fresh.id(),
  });
  const byFoundingKey = (type: string, payload: JsonObject, at: number) =>
    circleEvent(keys.founding, scope, { type, auth: null }, payload, seed(at));
  const stewards = [keys.founder.publicKey, ...founding.coFounders];
  const membership = membershipEntity(scope, keys.founder.publicKey);
  const { kind, name, description, join } = founding;
  const events = [
    byFoundingKey(
      EVENT.charterSet,
      { fields: { kind, name, description, join } },
      1,
    ),
    ...stewards.flatMap((grantee) =>
      ["steward", "gallant"].map((role) =>
        byFoundingKey(EVENT.roleGranted, { grantee, role }, 1),
      ),
    ),
    circleEvent(
      keys.founder,
      scope,
      { type: EVENT.membershipJoined, auth: null },
      { visor: "named" },
      seed(2, membership),
    ),
  ];
  if (join === "open") return events;
  const admit = circleEvent(
    keys.founding,
    scope,
    { type: EVENT.membershipAdmitted, auth: null },
    { member: keys.founder.publicKey },
    seed(3, membership),
  );
  return [...events, admit];
}

/** What a founder hands a Seneschal to recognize (decision 2): the kind and the key. */
export function circleCode(kind: CircleKind, foundingKey: Hex): string {
  return `${kind}:${foundingKey}`;
}

export function parseCircleCode(
  code: string,
): { kind: CircleKind; foundingKey: Hex } | null {
  const match = CIRCLE_CODE.exec(code.trim());
  const [, kind, foundingKey] = match ?? [];
  if (kind !== "chapter" && kind !== "fellowship") return null;
  return isHex256(foundingKey) ? { kind, foundingKey } : null;
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join(
    "",
  );
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

function fromBase64Url(code: string): string | null {
  const base64 = code.trim().replaceAll("-", "+").replaceAll("_", "/");
  // A length of 4n+1 is no base64 at all; atob would throw on it.
  if (!/^[A-Za-z0-9+/]*$/.test(base64) || base64.length % 4 === 1) return null;
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** An invite as text, to read out, paste or send (decision 6). */
export function inviteCode(invite: Invite): string {
  return toBase64Url(JSON.stringify(invite));
}

/** The invite when the code is well formed and its signature holds; else null. */
export function parseInviteCode(code: string): Invite | null {
  const json = fromBase64Url(code);
  if (json === null) return null;
  try {
    return parseInvite(JSON.parse(json));
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

/** A fresh founding key pair, from the same 32 random bytes a root secret uses. */
export function foundingKeyPair(secretKey: Hex): KeyPair {
  return { secretKey, publicKey: publicKeyOf(secretKey) };
}
