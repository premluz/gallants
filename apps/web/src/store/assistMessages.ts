// What the store worker sends of a Fellowship assisting a Chapter (ADR-023, decision
// 15): the agreements a Circle made, and the rosters lent to a Chapter's Marshal.
import { type Hex, isHex256 } from "@gallants/protocol";
import { isRecord } from "./messages.ts";
import { parseRosterEntry, type RosterView } from "./rosterMessages.ts";

/** A standing agreement; only `by` can end it, by redacting `event`. */
export type AssistView = { event: Hex; chapter: Hex; by: Hex };

/** An assisting Fellowship's standing members, as its own Marshal would read them. */
export type LentRoster = { scope: string; roster: RosterView[] };

function fail(what: string): never {
  throw new Error(`store client: the worker sent a malformed ${what}`);
}

export function parseAssist(value: unknown): AssistView {
  if (!isRecord(value)) fail("agreement to assist");
  const { event, chapter, by } = value;
  if (!isHex256(event) || !isHex256(chapter) || !isHex256(by)) {
    fail("agreement to assist");
  }
  return { event, chapter, by };
}

export function parseLent(value: unknown): LentRoster {
  if (!isRecord(value)) fail("lent roster");
  const { scope, roster } = value;
  if (typeof scope !== "string" || !Array.isArray(roster)) fail("lent roster");
  return { scope, roster: roster.map(parseRosterEntry) };
}

export function parseScopes(value: unknown): string[] {
  if (!Array.isArray(value)) fail("scope list");
  return value.map((scope) =>
    typeof scope === "string" ? scope : fail("scope"),
  );
}
