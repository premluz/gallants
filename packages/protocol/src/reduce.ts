import {
  type CircleState,
  type RecognizedCircles,
  reduceCircleLog,
  reduceRecognitions,
} from "./circles/circleLog.ts";
import { foundingKeyOf } from "./circles/scope.ts";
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
  /** Circles a Seneschal recognized, where this scope is the Order's (ADR-020). */
  circles: RecognizedCircles;
  /** Events that were kept but changed nothing, with the reason, by event id. */
  skipped: { [eventId: string]: string };
} & CircleState;

/**
 * Derives state from a set of events that `verifyEvent` accepted or classed as
 * unknown. The result depends only on the set, never on its order (REQ-023).
 * `root` is the Order's founding key; a Circle's chain ends at the key its scope is
 * named by. Use `reduceCircle` for a Circle, so its recognition is checked.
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
    grants: reduceGrants(ordered, authority, skip),
    reports: runMachine(ordered, REPORT_MACHINE, authority, skip),
    summonses: runMachine(ordered, SUMMONS_MACHINE, authority, skip),
    skills: reduceSkills(ordered, authority, skip),
    circles: reduceRecognitions(ordered, authority, skip),
    ...reduceCircleLog(ordered, authority, skip),
    skipped,
  };
}

/**
 * A Circle's events count only once a Seneschal has recognized it (ADR-020, decision
 * 2). `recognized` comes from the Order's state; events of any other Circle are kept
 * and skipped as `unrecognized`.
 */
export function reduceCircle(
  events: readonly SignedEvent[],
  root: Hex,
  recognized: RecognizedCircles,
): ScopeState {
  const isRecognized = (event: SignedEvent) => {
    const key = foundingKeyOf(event.header.scope);
    return key === null || Object.hasOwn(recognized, key);
  };
  const state = reduceEvents(events.filter(isRecognized), root);
  for (const event of events) {
    if (!isRecognized(event)) state.skipped[event.id] = "unrecognized";
  }
  return state;
}
