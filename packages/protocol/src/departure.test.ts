// ADR-034, decisions 2 and 3: what a member wrote about themselves goes with the
// account; what they signed for others stays.
import { expect, test } from "vitest";
import { leavesWithAccount } from "./departure.ts";
import { EVENT, isKnownType } from "./schemas.ts";

test("a member's own words go; what others rest on stays", () => {
  for (const type of [
    EVENT.profileSet,
    EVENT.postPublished,
    EVENT.commentAdded,
    EVENT.reactionSet,
    EVENT.reportSubmitted,
    EVENT.reportFeedback,
    EVENT.summonsAccepted,
    EVENT.summonsNote,
    EVENT.questJoined,
    EVENT.musterAnswered,
    EVENT.sanctionAppealed,
  ]) {
    expect(isKnownType(type)).toBe(true);
    expect(leavesWithAccount(type)).toBe(true);
  }
  for (const type of [
    EVENT.vouchGiven,
    EVENT.craftConfirmed,
    EVENT.roleGranted,
    EVENT.callOpened,
    EVENT.summonsSent,
    EVENT.deedRecorded,
    EVENT.sanctionImposed,
    EVENT.membershipJoined,
    EVENT.redacted,
  ]) {
    expect(leavesWithAccount(type)).toBe(false);
  }
});
