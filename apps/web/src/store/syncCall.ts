// The store worker's sync call: one push-then-pull with the Keep (SPEC-005).
import type { KeyPair } from "@gallants/protocol";
import { parseIdentity } from "./imageMessages.ts";

export type SyncCall = {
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
};

function textsOf(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const texts = value.filter((item) => typeof item === "string");
  return texts.length === value.length ? texts : null;
}

export function parseSyncCall(input: Record<string, unknown>): SyncCall | null {
  const { kind, keep, isRetry } = input;
  const identity = parseIdentity(input.identity);
  if (kind !== "sync" || typeof keep !== "string" || identity === null) {
    return null;
  }
  if (typeof isRetry !== "boolean") return null;
  const scopes = textsOf(input.scopes);
  const circles = textsOf(input.circles);
  const left = textsOf(input.left);
  if (scopes === null || circles === null || left === null) return null;
  return { kind, keep, identity, scopes, circles, left, isRetry };
}
