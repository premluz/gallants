// Account deletion's calls to the store worker (ADR-034, decisions 1 and 6): what the
// persona must redact, and deleting the store's file once the Keep has it all.
import { type Hex, isHex256 } from "@gallants/protocol";
import type { OwnPayload } from "@gallants/store";
import { isRecord } from "./messages.ts";

export type DepartureCall =
  | { kind: "ownPayloads"; author: Hex }
  | { kind: "wipe" };

export function parseDepartureCall(
  input: Record<string, unknown>,
): DepartureCall | null {
  const { kind, author } = input;
  if (kind === "wipe") return { kind };
  if (kind === "ownPayloads" && isHex256(author)) return { kind, author };
  return null;
}

export function parseOwnPayloads(value: unknown): OwnPayload[] {
  if (!Array.isArray(value)) throw new Error("malformed own payloads");
  return value.map((item: unknown) => {
    if (!isRecord(item) || typeof item.scope !== "string") {
      throw new Error("malformed own payload");
    }
    if (!isHex256(item.id)) throw new Error("malformed own payload id");
    return { scope: item.scope, id: item.id };
  });
}
