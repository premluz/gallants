import type { Hex } from "./crypto.ts";
import type { SignedEvent } from "./envelope.ts";
import { orderedUnique } from "./order.ts";
import { honorRedactions } from "./redaction.ts";
import { buildAuthority } from "./reducers/authority.ts";
import { type GrantState, reduceGrants } from "./reducers/grants.ts";
import { type EntityState, runMachine } from "./reducers/machine.ts";
import { type ProfileState, reduceProfiles } from "./reducers/profile.ts";
import { reduceSkills, type SkillState } from "./reducers/skills.ts";
import { REPORT_MACHINE, SUMMONS_MACHINE } from "./reducers/workflows.ts";
import { isKnownType } from "./schemas.ts";

export type ScopeState = {
  profiles: { [persona: string]: ProfileState };
  grants: { [grantId: string]: GrantState };
  reports: { [entity: string]: EntityState };
  summonses: { [entity: string]: EntityState };
  /** The shared skill list where this scope is the Order's, by skill key. */
  skills: { [key: string]: SkillState };
  /** Events that were kept but changed nothing, with the reason, by event id. */
  skipped: { [eventId: string]: string };
};

/**
 * Derives state from a set of events that `verifyEvent` accepted or classed as
 * unknown. The result depends only on the set, never on its order (REQ-023).
 * `root` is the founding key that the chain of role grants ends at.
 */
export function reduceEvents(
  events: readonly SignedEvent[],
  root: Hex,
): ScopeState {
  const skipped: { [eventId: string]: string } = {};
  const skip = (event: SignedEvent, reason: string): void => {
    skipped[event.id] = reason;
  };
  const ordered = honorRedactions(orderedUnique(events)).filter((event) => {
    if (isKnownType(event.header.type)) return true;
    skip(event, "unknown_type");
    return false;
  });
  const authority = buildAuthority(ordered, root);
  return {
    profiles: reduceProfiles(ordered, skip),
    grants: reduceGrants(ordered, authority),
    reports: runMachine(ordered, REPORT_MACHINE, authority, skip),
    summonses: runMachine(ordered, SUMMONS_MACHINE, authority, skip),
    skills: reduceSkills(ordered, authority, skip),
    skipped,
  };
}
