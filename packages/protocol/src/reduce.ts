import { reduceChronicle } from "./chronicle/chronicle.ts";
import type { ChronicleState } from "./chronicle/state.ts";
import type { Fellows } from "./circles/assists.ts";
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
import { reduceQuests } from "./quests/quests.ts";
import type { QuestsState } from "./quests/state.ts";
import { honorRedactions } from "./redaction.ts";
import { type Authority, buildAuthority } from "./reducers/authority.ts";
import {
  type CallState,
  feedbackOf,
  reduceCalls,
  servedQualifications,
} from "./reducers/calls.ts";
import {
  type CardState,
  type Confirmations,
  reduceCards,
  reduceConfirmations,
} from "./reducers/cards.ts";
import {
  type DeedState,
  type DispatchState,
  reduceDispatch,
} from "./reducers/dispatch.ts";
import { type GrantState, reduceGrants } from "./reducers/grants.ts";
import { type EntityState, runMachine } from "./reducers/machine.ts";
import { type ProfileState, reduceProfiles } from "./reducers/profile.ts";
import { reduceSkills, type SkillState } from "./reducers/skills.ts";
import type { SummonsState } from "./reducers/summonsState.ts";
import { REPORT_MACHINE } from "./reducers/workflows.ts";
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
  summonses: { [entity: string]: SummonsState };
  /** Deeds a Marshal recorded, by the Deed's entity (ADR-023, decision 13). */
  deeds: { [entity: string]: DeedState };
  /** Members' cards in a Circle, by persona (ADR-023, decision 1). */
  cards: { [persona: string]: CardState };
  /** Regulated crafts a Steward confirmed, by member (REQ-067). */
  confirmations: Confirmations["confirmations"];
  confirmationEvents: Confirmations["confirmationEvents"];
  /** The shared skill list where this scope is the Order's, by skill key. */
  skills: { [key: string]: SkillState };
  /** Circles a Seneschal recognized, where this scope is the Order's (ADR-020). */
  circles: RecognizedCircles;
  /** Posts, comments, reactions and notices (ADR-025). */
  chronicle: ChronicleState;
  /** Quests and Musters (ADR-026). */
  quests: QuestsState;
  /** Events that were kept but changed nothing, with the reason, by event id. */
  skipped: { [eventId: string]: string };
} & CircleState;

/** Each Call with its closure, the places taken and the feedback laid over it. */
function withClosures(
  opened: { readonly [entity: string]: CallState },
  dispatch: Pick<DispatchState, "closed" | "taken">,
  helped: ReadonlyMap<string, string>,
): { [entity: string]: CallState } {
  const calls: { [entity: string]: CallState } = {};
  for (const [entity, call] of Object.entries(opened)) {
    const closure = dispatch.closed[entity];
    calls[entity] = {
      ...call,
      status: closure === undefined ? "open" : "closed",
      outcome: closure?.outcome ?? null,
      taken: dispatch.taken[entity] ?? 0,
      helped: helped.get(call.report) ?? null,
    };
  }
  return calls;
}

type Skip = (event: SignedEvent, reason: string) => void;

/** Protocol order with redactions honored; an unknown type is kept and skipped. */
function knownInOrder(events: readonly SignedEvent[], skip: Skip) {
  return honorRedactions(orderedUnique(events)).filter((event) => {
    if (isKnownType(event.header.type)) return true;
    skip(event, "unknown_type");
    return false;
  });
}

function dispatchOf(
  ordered: readonly SignedEvent[],
  calls: { readonly [entity: string]: CallState },
  { memberships }: CircleState,
  rules: { authority: Authority; fellows: Fellows | null },
  skip: Skip,
): DispatchState {
  return reduceDispatch(ordered, { calls, memberships, ...rules }, skip);
}

/** The Report events the machine accepted, in protocol order. */
function appliedReportSteps(
  ordered: readonly SignedEvent[],
  skipped: { readonly [eventId: string]: string },
): SignedEvent[] {
  return ordered.filter(
    ({ id, header }) =>
      Object.hasOwn(REPORT_MACHINE.steps, header.type) &&
      !Object.hasOwn(skipped, id),
  );
}

const qualifiedIn = (applied: readonly SignedEvent[]) =>
  applied.filter((event) => event.header.type === EVENT.reportQualified);

/**
 * Derives state from a set of events that `verifyEvent` accepted or classed as
 * unknown. The result depends only on the set, never on its order (REQ-023).
 * `root` is the Order's founding key; a Circle's chain ends at the key its scope is
 * named by. Use `reduceCircle` for a Circle, so its recognition is checked. `fellows`
 * comes from whoever holds the assisting Fellowships' logs, which is the Keep.
 */
export function reduceEvents(
  events: readonly SignedEvent[],
  root: Hex,
  fellows: Fellows | null = null,
): ScopeState {
  const skipped: { [eventId: string]: string } = {};
  const skip = (event: SignedEvent, reason: string): void => {
    skipped[event.id] = reason;
  };
  const ordered = knownInOrder(events, skip);
  const authority = buildAuthority(ordered, root);
  const reports = runMachine(ordered, REPORT_MACHINE, authority, skip);
  const applied = appliedReportSteps(ordered, skipped);
  const qualified = qualifiedIn(applied);
  const circle = reduceCircleLog(ordered, authority, skip);
  const served = servedQualifications(ordered, authority);
  const feedback = feedbackOf(ordered, skipped);
  // Taken as accepted, so the machine's "superseded" for want of the Report is lifted.
  for (const event of [...served, ...feedback.served]) delete skipped[event.id];
  const accepted = [...qualified, ...served];
  const opened = reduceCalls(ordered, authority, accepted, skip);
  const by = { authority, fellows };
  const dispatch = dispatchOf(ordered, opened, circle, by, skip);
  return {
    profiles: reduceProfiles(ordered, skip),
    grants: reduceGrants(ordered, authority, skip),
    reports,
    reportRecords: reportRecords(applied),
    calls: withClosures(opened, dispatch, feedback.helped),
    summonses: dispatch.summonses,
    deeds: dispatch.deeds,
    cards: reduceCards(ordered, circle.memberships, skip),
    ...reduceConfirmations(ordered, authority, skip),
    skills: reduceSkills(ordered, authority, skip),
    circles: reduceRecognitions(ordered, authority, skip),
    chronicle: reduceChronicle(ordered, authority, skip),
    quests: reduceQuests(ordered, authority, skip),
    ...circle,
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
