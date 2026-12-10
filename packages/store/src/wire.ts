import type { Hex, SignedEvent } from "@gallants/protocol";

/** The Keep's answer per pushed event (SPEC-005, step 3). */
export type PushOutcome =
  | { id: string; status: "accepted" }
  | { id: string; status: "duplicate" }
  | { id: string; status: "rejected"; reason: string };

/** Events after a cursor, in the Keep's arrival order (SPEC-005, step 2). */
/**
 * `lineage` names the Keep's database; it changes when the Keep is restored, and a
 * device that sees it change re-pushes what it holds (REQ-058, Q-015 default).
 */
export type PullPage = {
  events: unknown[];
  cursor: string;
  more: boolean;
  lineage: string;
};

export interface KeepTransport {
  /** Cursors are per Keep, so the store needs to know which Keep answered. */
  readonly keep: string;
  /** Whose session this is: a change of its standing restarts a pull (ADR-023). */
  readonly persona: Hex;
  push(events: readonly SignedEvent[]): Promise<PushOutcome[]>;
  pull(scope: string, cursor: string | null): Promise<PullPage>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseOutcome(input: unknown): PushOutcome {
  if (!isRecord(input) || typeof input.id !== "string") {
    throw new Error("push outcome without an event id");
  }
  const { id, status, reason } = input;
  if (status === "accepted" || status === "duplicate") return { id, status };
  if (status === "rejected" && typeof reason === "string") {
    return { id, status, reason };
  }
  throw new Error(`push outcome for ${id} has an unknown status`);
}

export function parsePushOutcomes(input: unknown): PushOutcome[] {
  if (!Array.isArray(input)) throw new Error("push answer is not a list");
  return input.map(parseOutcome);
}

export function parsePullPage(input: unknown): PullPage {
  if (!isRecord(input)) throw new Error("pull answer is not an object");
  const { events, cursor, more, lineage } = input;
  if (!Array.isArray(events) || typeof cursor !== "string") {
    throw new Error("pull answer lacks events or a cursor");
  }
  if (typeof more !== "boolean") throw new Error("pull answer lacks more");
  if (typeof lineage !== "string")
    throw new Error("pull answer lacks a lineage");
  return { events, cursor, more, lineage };
}

/** The Keep's answer to `hello`: a bearer token and the scopes it may read. */
export type HelloSession = { token: string; scopes: string[] };

export function parseChallenge(input: unknown): string {
  if (!isRecord(input) || typeof input.challenge !== "string") {
    throw new Error("hello answer lacks a challenge");
  }
  return input.challenge;
}

export function parseHelloSession(input: unknown): HelloSession {
  if (!isRecord(input) || typeof input.token !== "string") {
    throw new Error("hello answer lacks a token");
  }
  const { scopes } = input;
  if (
    !Array.isArray(scopes) ||
    !scopes.every((scope) => typeof scope === "string")
  ) {
    throw new Error("hello answer lacks a scope list");
  }
  return { token: input.token, scopes };
}
