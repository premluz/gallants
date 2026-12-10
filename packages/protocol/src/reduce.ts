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
import { type CallState, reduceCalls } from "./reducers/calls.ts";
import { type GrantState, reduceGrants } from "./reducers/grants.ts";
import { type EntityState, runMachine } from "./reducers/machine.ts";
import { type ProfileState, reduceProfiles } from "./reducers/profile.ts";
import { reduceSkills, type SkillState } from "./reducers/skills.ts";
import { REPORT_MACHINE, SUMMONS_MACHINE } from "./reducers/workflows.ts";
import { type ReportRecord, reportRecords } from "./reports/record.ts";
import { EVENT, isKnownType } from "./schemas.ts";

export type ScopeState = {
  profiles: { [persona: string]: ProfileState };
  grants: { [grantId: string]: GrantState };
  reports: { [entity: string]: EntityState };
  /** Each Report's assessed fields and log, as far as this reader holds them. */
  reportRecords: { [entity: string]: ReportRecord };
  /** Calls for Aid that an accepted qualification opened (ADR-022). */
  calls: { [entity: string]: CallState };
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
  const reports = runMachine(ordered, REPORT_MACHINE, authority, skip);
  const applied = ordered.filter(
    ({ id, header }) =>
      Object.hasOwn(REPORT_MACHINE.steps, header.type) &&
      !Object.hasOwn(skipped, id),
  );
  const qualified = applied.filter(
    (event) => event.header.type === EVENT.reportQualified,
  );
  return {
    profiles: reduceProfiles(ordered, skip),
    grants: reduceGrants(ordered, authority, skip),
    reports,
    reportRecords: reportRecords(applied),
    calls: reduceCalls(ordered, authority, qualified, skip),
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
