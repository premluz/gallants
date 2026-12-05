import { canonicalize, type JsonObject } from "./canonical.ts";
import { type Hex, publicKeyOf, sha256Hex, signHex } from "./crypto.ts";

export const ENVELOPE_VERSION = 1;

export type PayloadEncoding = "none" | "scope-key-v1";

/** The signed part of an event. It must never hold personal data (ADR-009). */
export type Header = {
  v: number;
  type: string;
  scope: string;
  entity: Hex;
  author: Hex;
  auth: Hex | null;
  lamport: number;
  parents: Hex[];
  created_at: number;
  visibility: string;
  payload_hash: Hex;
  payload_enc: PayloadEncoding;
};

/** A payload of `null` means the payload was redacted; the header still verifies. */
export type SignedEvent = {
  header: Header;
  id: Hex;
  sig: Hex;
  payload: JsonObject | null;
};

export type EventDraft = {
  type: string;
  scope: string;
  entity: Hex;
  auth: Hex | null;
  lamport: number;
  parents: Hex[];
  created_at: number;
  visibility: string;
  payload: JsonObject;
};

export function hashPayload(payload: JsonObject): Hex {
  return sha256Hex(canonicalize(payload));
}

export function headerId(header: Header): Hex {
  return sha256Hex(canonicalize(header));
}

/** Pure: the caller supplies the clock values and the payload salt. */
export function createEvent(draft: EventDraft, secretKey: Hex): SignedEvent {
  const header: Header = {
    v: ENVELOPE_VERSION,
    type: draft.type,
    scope: draft.scope,
    entity: draft.entity,
    author: publicKeyOf(secretKey),
    auth: draft.auth,
    lamport: draft.lamport,
    parents: draft.parents,
    created_at: draft.created_at,
    visibility: draft.visibility,
    payload_hash: hashPayload(draft.payload),
    payload_enc: "none",
  };
  const id = headerId(header);
  return { header, id, sig: signHex(id, secretKey), payload: draft.payload };
}
