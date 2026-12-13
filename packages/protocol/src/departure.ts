// Account deletion (ADR-034, decisions 1 to 3): which of a member's own events lose
// their payload when the member's device deletes the account. What the member wrote
// about themselves goes. What they signed for others stays, because another member's
// standing or help under way rests on it: grants, vouches, craft confirmations,
// decisions on Reports, Calls, Summonses, Deeds.
import { EVENT } from "./schemas.ts";

/** Why a departing device redacts its own events; the reason field of the redaction. */
export const DEPARTURE_REASON = "account deleted";

const PERSONAL: ReadonlySet<string> = new Set([
  EVENT.profileSet,
  EVENT.postPublished,
  EVENT.postEdited,
  EVENT.commentAdded,
  EVENT.commentEdited,
  EVENT.reactionSet,
  EVENT.reportSubmitted,
  EVENT.reportInfoAdded,
  EVENT.reportFeedback,
  EVENT.summonsAccepted,
  EVENT.summonsDeclined,
  EVENT.summonsNote,
  EVENT.summonsDone,
  EVENT.questJoined,
  EVENT.musterAnswered,
  EVENT.sanctionAppealed,
]);

/** Whether an event of this type, signed by the member, goes with their account. */
export function leavesWithAccount(type: string): boolean {
  return PERSONAL.has(type);
}
