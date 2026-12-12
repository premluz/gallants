// The store worker's audit calls (ADR-028, decisions 7, 12 and 14): the device's log
// and overview, a sync of one Circle's log from the Keep, and a Circle's export.
import { type Hex, isHex256, type KeyPair } from "@gallants/protocol";
import { parseIdentity } from "./imageMessages.ts";

export type AuditCall =
  | { kind: "audit"; personas: Hex[] }
  | { kind: "auditSync"; keep: string; identity: KeyPair; scope: string }
  | { kind: "export"; scope: string };

export function parseAuditCall(
  input: Record<string, unknown>,
): AuditCall | null {
  const { kind, personas, keep, scope } = input;
  if (kind === "audit" && Array.isArray(personas)) {
    return personas.every(isHex256) ? { kind, personas } : null;
  }
  if (kind === "export" && typeof scope === "string") return { kind, scope };
  const identity = parseIdentity(input.identity);
  const isSync = typeof keep === "string" && typeof scope === "string";
  if (kind === "auditSync" && isSync && identity !== null) {
    return { kind, keep, identity, scope };
  }
  return null;
}
