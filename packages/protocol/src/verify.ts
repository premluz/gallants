import { isJson, isRecord, type JsonObject } from "./canonical.ts";
import { isHex128, isHex256, isHex512, verifyHex } from "./crypto.ts";
import {
  ENVELOPE_VERSION,
  type Header,
  hashPayload,
  headerId,
  type PayloadEncoding,
  type SignedEvent,
} from "./envelope.ts";
import { isKnownType, payloadMatchesSchema } from "./schemas.ts";

export type RejectReason =
  | "malformed_event"
  | "id_mismatch"
  | "bad_signature"
  | "payload_hash_mismatch"
  | "schema_violation";

/** "unknown" events are kept and relayed but never applied (REQ-022). */
export type Verdict =
  | { status: "valid"; event: SignedEvent }
  | { status: "unknown"; why: "envelope_version" | "event_type" }
  | { status: "rejected"; reason: RejectReason };

const HEADER_FIELDS = 12;
const EVENT_FIELDS = 4;
const SCOPE = /^(order|persona:[0-9a-f]{64}|circle:[0-9a-f]{64})$/;
// One audience, or several joined by `+` (ADR-021, decision 6).
// `members`: members of the Order, in its scope (ADR-025, decision 1). `attendees`: a
// Muster's organizers, Stewards and those holding a place (ADR-026, decision 7).
const AUDIENCE =
  "(public|order|members|circle|participants|attendees|role:[a-z_]+)";
const VISIBILITY = new RegExp(`^${AUDIENCE}(\\+${AUDIENCE})*$`);
const TYPE = /^[a-z_]+(\.[a-z_]+)+$/;

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isEncoding(value: unknown): value is PayloadEncoding {
  return value === "none" || value === "scope-key-v1";
}

function isIdList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isHex256);
}

function parseHeader(input: Record<string, unknown>): Header | null {
  if (Object.keys(input).length !== HEADER_FIELDS) return null;
  const { v, type, scope, entity, author, auth, lamport, parents } = input;
  const { created_at, visibility, payload_hash, payload_enc } = input;
  if (v !== ENVELOPE_VERSION) return null;
  if (typeof type !== "string" || !TYPE.test(type)) return null;
  if (typeof scope !== "string" || !SCOPE.test(scope)) return null;
  if (!isHex128(entity) || !isHex256(author)) return null;
  if (auth !== null && !isHex256(auth)) return null;
  if (!isCount(lamport) || !isCount(created_at) || !isIdList(parents))
    return null;
  if (typeof visibility !== "string" || !VISIBILITY.test(visibility))
    return null;
  if (!isHex256(payload_hash) || !isEncoding(payload_enc)) return null;
  return {
    v,
    type,
    scope,
    entity,
    author,
    auth,
    lamport,
    parents,
    created_at,
    visibility,
    payload_hash,
    payload_enc,
  };
}

function parsePayload(input: unknown): JsonObject | null | undefined {
  if (input === null) return null;
  return isRecord(input) && isJson(input) ? input : undefined;
}

function reject(reason: RejectReason): Verdict {
  return { status: "rejected", reason };
}

function checkPayload(event: SignedEvent): Verdict {
  const { header, payload } = event;
  if (payload !== null && hashPayload(payload) !== header.payload_hash) {
    return reject("payload_hash_mismatch");
  }
  if (!isKnownType(header.type))
    return { status: "unknown", why: "event_type" };
  if (payload !== null && !payloadMatchesSchema(header.type, payload)) {
    return reject("schema_violation");
  }
  return { status: "valid", event };
}

/**
 * Checks shape only: no hashing, no signature. For reading back events this device
 * already verified; anything from outside goes through `verifyEvent`.
 */
export function parseEvent(input: unknown): SignedEvent | null {
  if (!isRecord(input) || Object.keys(input).length !== EVENT_FIELDS)
    return null;
  if (!isRecord(input.header)) return null;
  const header = parseHeader(input.header);
  const payload = parsePayload(input.payload);
  const { id, sig } = input;
  if (header === null || payload === undefined) return null;
  if (!isHex256(id) || !isHex512(sig)) return null;
  return { header, id, sig, payload };
}

/** Checks an event from any source without contacting anyone (REQ-020, REQ-021). */
export function verifyEvent(input: unknown): Verdict {
  if (
    isRecord(input) &&
    isRecord(input.header) &&
    isCount(input.header.v) &&
    input.header.v !== ENVELOPE_VERSION
  ) {
    return { status: "unknown", why: "envelope_version" };
  }
  const event = parseEvent(input);
  if (event === null) return reject("malformed_event");
  if (headerId(event.header) !== event.id) return reject("id_mismatch");
  if (!verifyHex(event.sig, event.id, event.header.author)) {
    return reject("bad_signature");
  }
  return checkPayload(event);
}
