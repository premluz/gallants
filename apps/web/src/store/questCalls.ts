// The store worker's Quest calls (ADR-026): the device's own view, and a search of the
// Keep's `GET /quests`, which lists what is open Order-wide beyond the device's Circles.
import { type Hex, isHex256, type KeyPair } from "@gallants/protocol";
import { parseIdentity } from "./imageMessages.ts";

export type QuestCall =
  | { kind: "quests"; personas: Hex[] }
  | { kind: "keepQuests"; keep: string; identity: KeyPair; query: string };

export function parseQuestCall(
  input: Record<string, unknown>,
): QuestCall | null {
  const { kind, personas, keep, query } = input;
  if (
    kind === "quests" &&
    Array.isArray(personas) &&
    personas.every(isHex256)
  ) {
    return { kind, personas };
  }
  const identity = parseIdentity(input.identity);
  const isSearch = typeof keep === "string" && typeof query === "string";
  if (kind === "keepQuests" && isSearch && identity !== null) {
    return { kind, keep, identity, query };
  }
  return null;
}
