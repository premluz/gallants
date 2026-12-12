// The store worker's moderation call (ADR-028): the device's queue, sanctions and
// removals in the Circles these personas joined.
import { type Hex, isHex256 } from "@gallants/protocol";

export type ModerationCall = { kind: "moderation"; personas: Hex[] };

export function parseModerationCall(
  input: Record<string, unknown>,
): ModerationCall | null {
  const { kind, personas } = input;
  const isList = Array.isArray(personas) && personas.every(isHex256);
  return kind === "moderation" && isList ? { kind, personas } : null;
}
