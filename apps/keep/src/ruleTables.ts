// What the Keep reads to decide on an event: which stored events bear on a rule, and
// which of the protocol's skip reasons mean the event is refused (TEST-009).
import { EVENT, type SignedEvent } from "@gallants/protocol";

/** A sanction stops its member's grants and joins (ADR-028, decision 5). */
export const SANCTION_TYPES: readonly string[] = [
  EVENT.sanctionImposed,
  EVENT.sanctionAppealed,
  EVENT.sanctionReviewed,
];

/**
 * Events that decide who holds which role; every authorization check needs them. In a
 * Circle a role also needs its holder's visor and vouches, and a join the Charter's
 * join mode (ADR-020).
 */
export const AUTHORITY_TYPES = [
  EVENT.roleGranted,
  EVENT.roleRevoked,
  EVENT.redacted,
  EVENT.membershipJoined,
  EVENT.vouchGiven,
  EVENT.charterSet,
  ...SANCTION_TYPES,
];

/** Who is a member also turns on admissions, departures and removals. */
export const READER_TYPES = [
  ...AUTHORITY_TYPES,
  EVENT.membershipAdmitted,
  EVENT.membershipLeft,
  EVENT.membershipRemoved,
];

export const RECOGNITION_TYPES = [
  EVENT.roleGranted,
  EVENT.roleRevoked,
  EVENT.redacted,
  EVENT.circleRecognized,
];

/** Reducer skip reasons that mean the author had no right to the change (TEST-009). */
export const REFUSED = new Set([
  "unauthorized",
  "not_owner",
  "not_a_circle",
  // A card (ADR-023, decision 1).
  "not_a_member",
  "not_card_entity",
  // Dispatch (ADR-023, decisions 8 to 14). The Keep holds the Call and the Summons,
  // so what a device takes on trust is checked here.
  "no_call",
  "closed",
  "not_summonable",
  "no_summons",
  // A Call no standing qualification names (ADR-024, decision 4).
  "unqualified",
  // The Chronicle (ADR-025). The reducer's own names, so no other reducer's reasons
  // are refused by accident.
  "wrong_scope",
  "wrong_visibility",
  "member_post_in_order",
  "post_exists",
  "notice_exists",
  "notices_off",
  "malformed",
  "no_post",
  "no_comment",
  "deleted",
  // Quests and Musters (ADR-026), by the reducer's own names.
  "quest_exists",
  "no_quest",
  "ended",
  "already_published",
  "not_published",
  "proposer",
  // Moderation (ADR-028), by the reducer's own names; `suspended` is also refused by
  // the Keep's own clock.
  "suspended",
  "expelled",
  "self_sanction",
  "missing_until",
  "unknown_sanction",
  "own_sanction",
  "no_appeal",
  "not_removable",
  "no_target",
]);

/** Every Quest and Muster event (ADR-026), which `QuestRules` reduces per scope. */
export const QUEST_TYPES: readonly string[] = [
  EVENT.questProposed,
  EVENT.questPublished,
  EVENT.questOrganizer,
  EVENT.questEdited,
  EVENT.questJoined,
  EVENT.questUpdate,
  EVENT.questClosed,
  EVENT.musterProposed,
  EVENT.musterPublished,
  EVENT.musterEdited,
  EVENT.musterAnswered,
  EVENT.musterPlaced,
  EVENT.musterCancelled,
];

/** What lists a Circle's scope to members of the Order beyond it (ADR-026, 4). */
export const PUBLICATIONS: readonly string[] = [
  EVENT.questPublished,
  EVENT.musterPublished,
];

/** Order writes open to any member of the Order (ADR-025, decisions 5 and 6). */
export const ORDER_MEMBER_WRITES: ReadonlySet<string> = new Set([
  EVENT.commentAdded,
  EVENT.reactionSet,
]);

/** The payload field naming whose Report a copy is (ADR-022, decision 7). */
export const REPORTER = "reporter";
/** The payload field naming whom a Summons summons. */
export const GALLANT = "gallant";

/** Steps a Report's creator may repeat, and how many the Keep takes (ADR-021). */
export const CREATOR_STEPS: ReadonlySet<string> = new Set([
  EVENT.reportInfoAdded,
  EVENT.reportWithdrawn,
]);
export const FOLLOW_UP_CAP = 20;

/** Payload fields that name another entity of the scope a rule must read. A Muster
 * names its Quest, whose organizers act on it too (ADR-026); a merge names the Report
 * it goes into, which must still stand. */
const REFERENCES = ["call", "report", "summons", "quest", "into"] as const;
/** A Deed names a Summons, which names a Call, which names a Report. */
export const REFERENCE_HOPS = 3;

/** The entities these events name and `seen` does not hold yet. */
export function referencesOf(
  events: readonly SignedEvent[],
  seen: ReadonlySet<string>,
): string[] {
  const found = new Set<string>();
  for (const event of events) {
    for (const field of REFERENCES) {
      const entity = event.payload?.[field];
      if (typeof entity === "string" && !seen.has(entity)) found.add(entity);
    }
  }
  return [...found];
}

/** Never matches an entity id, for loads that want only `types`. */
export const NO_ENTITY = "";

type Need = { field: string; type: string; reason: string };
/**
 * What an event must name among the Keep's own events. A device not served the Call
 * or the Summons takes these on trust (ADR-023, decisions 8 and 13); the Keep holds
 * every entity of a scope, so here a missing one is a refusal.
 */
const NEEDS: Readonly<Record<string, Need>> = {
  [EVENT.summonsSent]: {
    field: "call",
    type: EVENT.callOpened,
    reason: "no_call",
  },
  [EVENT.deedRecorded]: {
    field: "summons",
    type: EVENT.summonsSent,
    reason: "no_summons",
  },
};

/** Why `event` cannot stand on what the Keep holds, or null. */
export function missingOf(
  event: SignedEvent,
  held: readonly SignedEvent[],
): string | null {
  const need = NEEDS[event.header.type];
  if (need === undefined || event.payload === null) return null;
  const named = event.payload[need.field];
  const isHeld = held.some(
    (e) => e.header.type === need.type && e.header.entity === named,
  );
  return isHeld ? null : need.reason;
}
