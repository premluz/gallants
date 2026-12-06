// The messages between the page and the store worker. Both sides parse what they
// receive: a worker boundary is typed `any`, and a malformed message must fail loudly.
import {
  type Hex,
  isHex256,
  parseEvent,
  type ScopeState,
  type SignedEvent,
} from "@gallants/protocol";

export type ProfileView = ScopeState["profiles"][string];

type Call =
  | { kind: "open"; filename: string; root: Hex }
  | { kind: "record"; event: SignedEvent }
  | { kind: "profile"; scope: string; persona: Hex }
  | { kind: "close" };

export type StoreCall = Call;
export type StoreRequest = Call & { id: number };

export type StoreReply =
  | { id: number; ok: true; value: unknown }
  | { id: number; ok: false; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseCall(input: Record<string, unknown>): Call {
  const { kind, filename, root, event, scope, persona } = input;
  if (kind === "close") return { kind };
  if (kind === "open" && typeof filename === "string" && isHex256(root)) {
    return { kind, filename, root };
  }
  if (kind === "profile" && typeof scope === "string" && isHex256(persona)) {
    return { kind, scope, persona };
  }
  if (kind === "record") {
    const parsed = parseEvent(event);
    if (parsed !== null) return { kind, event: parsed };
  }
  throw new Error(`store worker: malformed "${String(kind)}" request`);
}

/** Client ids start at 1, so a reply with this id is addressed to no call. */
export const UNADDRESSED = 0;

/** The id to answer under, even when the rest of the request is malformed. */
export function requestIdOf(input: unknown): number {
  return isRecord(input) && typeof input.id === "number"
    ? input.id
    : UNADDRESSED;
}

export function parseRequest(input: unknown): StoreRequest {
  if (!isRecord(input) || typeof input.id !== "number") {
    throw new Error("store worker: a request needs a numeric id");
  }
  return { ...parseCall(input), id: input.id };
}

export function parseReply(input: unknown): StoreReply {
  if (isRecord(input) && typeof input.id === "number") {
    if (input.ok === true)
      return { id: input.id, ok: true, value: input.value };
    if (input.ok === false && typeof input.message === "string") {
      return { id: input.id, ok: false, message: input.message };
    }
  }
  throw new Error("store client: the worker sent a malformed reply");
}

export function parseProfile(value: unknown): ProfileView | null {
  if (value === null) return null;
  if (
    isRecord(value) &&
    typeof value.removed === "boolean" &&
    isRecord(value.fields)
  ) {
    const fields: { [name: string]: string } = {};
    for (const [name, text] of Object.entries(value.fields)) {
      if (typeof text !== "string") {
        throw new Error(`store client: profile field ${name} is not text`);
      }
      fields[name] = text;
    }
    return { fields, removed: value.removed };
  }
  throw new Error("store client: the worker sent a malformed profile");
}
