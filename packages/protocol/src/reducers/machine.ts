import type { SignedEvent } from "../envelope.ts";
import type { Action } from "../permissions.ts";
import type { Authority } from "./authority.ts";

/**
 * Who may take a step: holders of a role action, the entity's creator, the persona it
 * names, or either of those two.
 */
export type Actor =
  | Action
  | "anyone"
  | "creator"
  | "subject"
  | "creator_or_subject";

export type Entities = ReadonlyMap<string, EntityState>;

export type Step = {
  from: readonly string[];
  to: string;
  by: Actor;
  /** States where the step is accepted and changes nothing. */
  stay?: readonly string[];
  /** What the step needs of the other entities as they stand when it is reached. */
  needs?: (event: SignedEvent, entities: Entities) => boolean;
};

/** `from: []` marks the step that creates the entity. */
export type Machine = {
  steps: Readonly<Record<string, Step>>;
  subjectField: string | null;
};

export type EntityState = {
  status: string;
  creator: string;
  subject: string | null;
  removed: boolean;
};

export type SkipReason = "unauthorized" | "superseded" | "no_target";

function subjectOf(event: SignedEvent, machine: Machine): string | null {
  if (machine.subjectField === null || event.payload === null) return null;
  const value = event.payload[machine.subjectField];
  return typeof value === "string" ? value : null;
}

function mayAct(
  event: SignedEvent,
  by: Actor,
  state: EntityState | undefined,
  authority: Pick<Authority, "allows">,
): boolean {
  if (by === "anyone") return true;
  const { author } = event.header;
  if (by === "creator") return state?.creator === author;
  if (by === "subject") return state?.subject === author;
  if (by === "creator_or_subject") {
    return state?.creator === author || state?.subject === author;
  }
  return authority.allows(event, by);
}

/**
 * Folds events that are already in protocol order. A step that is not allowed from the
 * current state loses to the one that sorted first and is reported as superseded
 * (REQ-025).
 */
export function runMachine(
  ordered: readonly SignedEvent[],
  machine: Machine,
  authority: Pick<Authority, "allows">,
  skip: (event: SignedEvent, reason: SkipReason) => void,
): { [entity: string]: EntityState } {
  const entities = new Map<string, EntityState>();
  for (const event of ordered) {
    const step = machine.steps[event.header.type];
    if (step === undefined) continue;
    const state = entities.get(event.header.entity);
    if (!mayAct(event, step.by, state, authority)) {
      skip(event, "unauthorized");
    } else if (step.needs !== undefined && !step.needs(event, entities)) {
      skip(event, "no_target");
    } else if (state === undefined && step.from.length === 0) {
      entities.set(event.header.entity, {
        status: step.to,
        creator: event.header.author,
        subject: subjectOf(event, machine),
        removed: event.payload === null,
      });
    } else if (state !== undefined && step.from.includes(state.status)) {
      state.status = step.to;
    } else if (state === undefined || !step.stay?.includes(state.status)) {
      skip(event, "superseded");
    }
  }
  return Object.fromEntries(entities);
}
