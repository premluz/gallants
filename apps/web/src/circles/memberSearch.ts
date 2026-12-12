// Search over a Circle's members on the device (ADR-028, decision 9): by the name or
// alias on their card, or by the start of their persona code. No member event is
// added for it; the device reads memberships and cards it already holds.
import type { Hex } from "@gallants/protocol";
import type { CircleView, MemberView } from "../store/circleMessages.ts";
import type { MemberRecord } from "../store/memberRecords.ts";
import { nameOf } from "./roster.ts";

export function memberName(view: CircleView, persona: Hex): string | null {
  const entry = view.roster.find((r) => r.persona === persona);
  return entry === undefined ? null : nameOf(entry);
}

export function searchMembers(view: CircleView, query: string): MemberView[] {
  const wanted = query.trim().toLowerCase();
  if (wanted === "") return view.members;
  return view.members.filter(
    (member) =>
      member.persona.startsWith(wanted) ||
      (memberName(view, member.persona)?.toLowerCase().includes(wanted) ??
        false),
  );
}

export function recordsFor(view: CircleView, persona: Hex): MemberRecord[] {
  return view.records.filter((record) => record.persona === persona);
}
