// Seals a stored event's payload (ADR-031, decisions 1 to 3): AES-256-GCM from Node's
// own crypto, a fresh nonce for each sealing, and the event's id as associated data,
// so a sealed payload moved to another event does not open. Headers stay plain.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { EVENT, isHex256 } from "@gallants/protocol";
import type { PayloadKeys } from "./payloadKeys.ts";

const CIPHER = "aes-256-gcm";
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const ENCODING = "base64";
const AUDIENCE_SEPARATOR = "+";
const ROLE_PREFIX = "role:";
const RESTRICTED: ReadonlySet<string> = new Set(["participants", "attendees"]);
/**
 * The keys the Keep finds its readers by, in SQL (`circlesNaming`, `names`): whom a
 * Summons names and who reported. They stay beside the sealed payload; they are
 * public keys, like the author's in the header (ADR-035).
 */
const ROUTING: Readonly<Record<string, string>> = {
  [EVENT.reportSubmitted]: "reporter",
  [EVENT.summonsSent]: "gallant",
};

type Sealed = { key: string; nonce: string; text: string };
type Json = Record<string, unknown>;

const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Whether a visibility names a role, the participants or the attendees. */
export function isRestricted(visibility: unknown): boolean {
  if (typeof visibility !== "string") return false;
  return visibility
    .split(AUDIENCE_SEPARATOR)
    .some((a) => a.startsWith(ROLE_PREFIX) || RESTRICTED.has(a));
}

function parsed(body: string): { event: Json; header: Json; id: string } {
  const event: unknown = JSON.parse(body);
  if (!isRecord(event) || !isRecord(event.header)) {
    throw new Error("a stored event is not an event");
  }
  if (typeof event.id !== "string") throw new Error("a stored event has no id");
  return { event, header: event.header, id: event.id };
}

function routing(header: Json, payload: Json): Json {
  const field = typeof header.type === "string" ? ROUTING[header.type] : null;
  const named = field == null ? null : payload[field];
  return field != null && isHex256(named) ? { [field]: named } : {};
}

function sealedOf(event: Json): Sealed | null {
  const { sealed } = event;
  if (sealed === undefined) return null;
  if (isRecord(sealed)) {
    const { key, nonce, text } = sealed;
    const isWhole =
      typeof key === "string" &&
      typeof nonce === "string" &&
      typeof text === "string";
    if (isWhole) return { key, nonce, text };
  }
  throw new Error(`event ${String(event.id)} is sealed malformed`);
}

export const idOf = (body: string): string => parsed(body).id;

/** The id of the key a stored body is sealed under, or null if it is not sealed. */
export function sealingKeyOf(body: string): string | null {
  return sealedOf(parsed(body).event)?.key ?? null;
}

/** The body as it is filed: a restricted payload sealed under the current key. */
export function sealBody(body: string, keys: PayloadKeys): string {
  const { event, header, id } = parsed(body);
  if (!isRestricted(header.visibility) || !isRecord(event.payload)) return body;
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv(CIPHER, keys.current.bytes, nonce);
  cipher.setAAD(Buffer.from(id));
  const text = Buffer.concat([
    cipher.update(JSON.stringify(event.payload), "utf8"),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  const sealed: Sealed = {
    key: keys.current.id,
    nonce: nonce.toString(ENCODING),
    text: text.toString(ENCODING),
  };
  const payload = routing(header, event.payload);
  return JSON.stringify({ ...event, payload, sealed });
}

/** The body as the Keep reads it; throws when its key is not held or it was moved. */
export function openBody(body: string, keys: PayloadKeys | null): string {
  const { event, id } = parsed(body);
  const sealed = sealedOf(event);
  if (sealed === null) return body;
  const key = keys?.byId.get(sealed.key);
  if (key === undefined) {
    throw new Error(`event ${id} is sealed under key ${sealed.key}, not held`);
  }
  const bytes = Buffer.from(sealed.text, ENCODING);
  const cut = bytes.length - TAG_BYTES;
  const opener = createDecipheriv(
    CIPHER,
    key.bytes,
    Buffer.from(sealed.nonce, ENCODING),
  );
  opener.setAAD(Buffer.from(id));
  opener.setAuthTag(bytes.subarray(cut));
  const text = Buffer.concat([
    opener.update(bytes.subarray(0, cut)),
    opener.final(),
  ]);
  const { sealed: _, ...rest } = event;
  const payload: unknown = JSON.parse(text.toString("utf8"));
  return JSON.stringify({ ...rest, payload });
}
