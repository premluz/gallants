// Dispatch in one pass over a scope's events in protocol order (ADR-023): Summonses,
// the Deeds recorded for them, and Calls closed. One pass, because a place freed or a
// Call closed changes what the next event may do.
import type { Fellows } from "../circles/assists.ts";
import type { MembershipState } from "../circles/membership.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT, readText } from "../schemas.ts";
import type { Authority } from "./authority.ts";
import type { CallState } from "./calls.ts";
import { SUMMONS_STEPS } from "./summonses.ts";
import type {
  Closure,
  DispatchContext,
  DispatchSkip,
  DispatchStep,
  SummonsState,
} from "./summonsState.ts";

export type DeedState = {
  summons: string;
  gallant: string;
  /** The Marshal who recorded it, and their clock. */
  by: string;
  recorded: number;
};

export type DispatchState = {
  summonses: { [entity: string]: SummonsState };
  /** Deeds by their own entity id; all a member outside dispatch is served. */
  deeds: { [entity: string]: DeedState };
  closed: { [call: string]: Closure };
  /** Places taken per Call. */
  taken: { [call: string]: number };
};

type Inputs = {
  calls: { readonly [entity: string]: CallState };
  memberships: { readonly [persona: string]: MembershipState };
  authority: Pick<Authority, "allows" | "isNamedGallantAt">;
  fellows: Fellows | null;
};

const close: DispatchStep = (context, event) => {
  const call = event.header.entity;
  if (!context.authority.allows(event, "dispatch_calls")) return "unauthorized";
  if (context.calls[call] === undefined) return "no_call";
  if (context.closed.has(call)) return "superseded";
  if (event.payload === null) return null;
  context.closed.set(call, {
    outcome: readText(event.payload, "outcome"),
    by: event.header.author,
    at: event.header.created_at,
  });
  return null;
};

/**
 * A Deed is one public event (decision 13). A reader who holds the Summons checks
 * that it is done by the Gallant named; a member who was never served it takes the
 * Deed as the Keep admitted it.
 */
function recordDeed(
  context: DispatchContext,
  deeds: Map<string, DeedState>,
  held: ReadonlySet<string>,
  event: SignedEvent,
): DispatchSkip | null {
  if (!context.authority.allows(event, "dispatch_calls")) return "unauthorized";
  if (event.payload === null) return null;
  const summons = readText(event.payload, "summons");
  const gallant = readText(event.payload, "gallant");
  if ([...deeds.values()].some((deed) => deed.summons === summons)) {
    return "superseded";
  }
  const state = context.summonses.get(summons);
  if (held.has(summons)) {
    if (state?.status !== "done" || state.subject !== gallant) {
      return "no_summons";
    }
    state.deed = event.header.entity;
  }
  const { author: by, created_at: recorded } = event.header;
  deeds.set(event.header.entity, { summons, gallant, by, recorded });
  return null;
}

const entitiesOf = (ordered: readonly SignedEvent[], type: string) =>
  new Set(
    ordered
      .filter((event) => event.header.type === type)
      .map((event) => event.header.entity),
  );

export function reduceDispatch(
  ordered: readonly SignedEvent[],
  inputs: Inputs,
  skip: (event: SignedEvent, reason: DispatchSkip) => void,
): DispatchState {
  const context: DispatchContext = {
    ...inputs,
    heldCalls: entitiesOf(ordered, EVENT.callOpened),
    heldGrants: new Set(
      ordered
        .filter((event) => event.header.type === EVENT.roleGranted)
        .map((event) => event.id),
    ),
    summonses: new Map(),
    closed: new Map(),
    taken: new Map(),
    turns: 0,
  };
  const heldSummonses = entitiesOf(ordered, EVENT.summonsSent);
  const deeds = new Map<string, DeedState>();
  for (const event of ordered) {
    const { type } = event.header;
    let reason: DispatchSkip | null = null;
    if (type === EVENT.callClosed) reason = close(context, event);
    else if (type === EVENT.deedRecorded) {
      reason = recordDeed(context, deeds, heldSummonses, event);
    } else reason = SUMMONS_STEPS[type]?.(context, event) ?? null;
    if (reason !== null) skip(event, reason);
  }
  return {
    summonses: Object.fromEntries(context.summonses),
    deeds: Object.fromEntries(deeds),
    closed: Object.fromEntries(context.closed),
    taken: Object.fromEntries(context.taken),
  };
}
