// The messages between the page and the store worker. Both sides parse what they
// receive: a worker boundary is typed `any`, and a malformed message must fail loudly.
import {
  type Hex,
  isHex128,
  isHex256,
  type KeyPair,
  parseEvent,
  type ScopeState,
  type SignedEvent,
} from "@gallants/protocol";
import type { EntityHead } from "@gallants/store";
import {
  type ImageCall,
  parseIdentity,
  parseImageCall,
} from "./imageMessages.ts";
import { parseQuestCall, type QuestCall } from "./questCalls.ts";

export type ProfileView = ScopeState["profiles"][string];

type Call =
  | { kind: "open"; filename: string; root: Hex }
  | { kind: "record"; event: SignedEvent }
  | { kind: "profile"; scope: string; persona: Hex }
  | { kind: "skills" }
  | { kind: "head"; scope: string; type: string; author: Hex }
  | { kind: "circles"; persona: Hex }
  /** Circles the persona never joined where a Summons names them. */
  | { kind: "summoned"; persona: Hex }
  | { kind: "chronicle"; personas: Hex[] }
  | { kind: "circle"; scope: string }
  | {
      kind: "sync";
      keep: string;
      identity: KeyPair;
      scopes: string[];
      /** Pushed to; pulled only where the Keep's hello lists them (ADR-020). */
      circles: string[];
      /** Those of `circles` the persona left: the Keep refuses a pull once it knows. */
      left: string[];
      /** Send postponed events now: the member asked, or the network came back. */
      isRetry: boolean;
    }
  | ImageCall
  | QuestCall
  | { kind: "close" };

export type StoreCall = Call;
export type StoreRequest = Call & { id: number };

export type StoreReply =
  | { id: number; ok: true; value: unknown }
  | { id: number; ok: false; message: string };

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** What one sync did, small enough to cross the worker boundary and to show. */
export type SyncSummary = {
  pushed: number;
  pulled: number;
  /** Events this device made that the Keep has not accepted yet. */
  waiting: number;
  /** Why the sync stopped early, or null when it ran to the end. */
  failed: string | null;
};

function textsOf(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const texts = value.filter((item) => typeof item === "string");
  return texts.length === value.length ? texts : null;
}

function parseSync(input: Record<string, unknown>): Call | null {
  const { keep, isRetry } = input;
  const identity = parseIdentity(input.identity);
  if (typeof keep !== "string" || identity === null) return null;
  if (typeof isRetry !== "boolean") return null;
  const scopes = textsOf(input.scopes);
  const circles = textsOf(input.circles);
  const left = textsOf(input.left);
  if (scopes === null || circles === null || left === null) return null;
  return { kind: "sync", keep, identity, scopes, circles, left, isRetry };
}

function parseCall(input: Record<string, unknown>): Call {
  const { kind, filename, root, event, scope, persona } = input;
  if (kind === "close" || kind === "skills") return { kind };
  if (kind === "open" && typeof filename === "string" && isHex256(root)) {
    return { kind, filename, root };
  }
  if (kind === "profile" && typeof scope === "string" && isHex256(persona)) {
    return { kind, scope, persona };
  }
  if (kind === "circles" && isHex256(persona)) return { kind, persona };
  if (kind === "summoned" && isHex256(persona)) return { kind, persona };
  const { personas } = input;
  if (kind === "chronicle" && Array.isArray(personas)) {
    if (personas.every(isHex256)) return { kind, personas };
  }
  if (kind === "circle" && typeof scope === "string") return { kind, scope };
  if (kind === "head" && typeof scope === "string" && isHex256(input.author)) {
    if (typeof input.type === "string") {
      return { kind, scope, type: input.type, author: input.author };
    }
  }
  if (kind === "sync") {
    const call = parseSync(input);
    if (call !== null) return call;
  }
  if (kind === "record") {
    const parsed = parseEvent(event);
    if (parsed !== null) return { kind, event: parsed };
  }
  const image = parseImageCall(input) ?? parseQuestCall(input);
  if (image !== null) return image;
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

export function parseSyncSummary(value: unknown): SyncSummary {
  if (
    isRecord(value) &&
    typeof value.pushed === "number" &&
    typeof value.pulled === "number" &&
    typeof value.waiting === "number" &&
    (value.failed === null || typeof value.failed === "string")
  ) {
    return {
      pushed: value.pushed,
      pulled: value.pulled,
      waiting: value.waiting,
      failed: value.failed,
    };
  }
  throw new Error("store client: the worker sent a malformed sync summary");
}

export function parseHead(value: unknown): EntityHead {
  if (isRecord(value) && typeof value.lamport === "number") {
    const { latest } = value;
    if (latest === null) return { lamport: value.lamport, latest };
    if (isRecord(latest) && isHex256(latest.id) && isHex128(latest.entity)) {
      return {
        lamport: value.lamport,
        latest: { id: latest.id, entity: latest.entity },
      };
    }
  }
  throw new Error("store client: the worker sent a malformed scope head");
}
