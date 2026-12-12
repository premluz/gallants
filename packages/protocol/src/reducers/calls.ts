// A Call for Aid as it is opened (ADR-022, decisions 2 to 4). Closing it is dispatch's
// (ADR-023, decision 14) and is laid over this state in `reduce.ts`.

import { foundingKeyOf } from "../circles/scope.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../schemas.ts";
import type { Authority } from "./authority.ts";
import type { DispatchState } from "./dispatch.ts";

export type CallState = {
  status: "open" | "closed";
  /** How a Marshal closed it; null while open. */
  outcome: string | null;
  /** Places taken: Summonses confirmed or done. */
  taken: number;
  /** Whether help arrived, as the reporter last said (`yes` or `no`); null if unsaid. */
  helped: string | null;
  creator: string;
  /** The Report whose qualification opened this Call. */
  report: string;
  /** The need as it is to be dispatched; empty once redacted. */
  fields: { [field: string]: string };
  /** The Warden's clock when the Call was opened; advisory. */
  opened: number;
  removed: boolean;
};

export type CallSkip =
  | "unauthorized"
  | "not_a_circle"
  | "unqualified"
  | "superseded";

type Qualification = { report: string; author: string };

/** The Call each accepted qualification names; the first in order keeps the id. */
function qualifications(
  accepted: readonly SignedEvent[],
): Map<string, Qualification> {
  const byCall = new Map<string, Qualification>();
  for (const event of accepted) {
    const call = event.payload?.call;
    if (typeof call !== "string" || byCall.has(call)) continue;
    byCall.set(call, {
      report: event.header.entity,
      author: event.header.author,
    });
  }
  return byCall;
}

/**
 * The qualifications a reader takes for Reports it was not served (ADR-024, decision
 * 3): a Marshal holds no `report.submitted`, so the first qualification of each such
 * Report in protocol order by a holder of the right stands in for the machine's.
 */
export function servedQualifications(
  ordered: readonly SignedEvent[],
  authority: Pick<Authority, "allows">,
): SignedEvent[] {
  const held = new Set(
    ordered
      .filter((event) => event.header.type === EVENT.reportSubmitted)
      .map((event) => event.header.entity),
  );
  const first = new Map<string, SignedEvent>();
  for (const event of ordered) {
    const { type, entity } = event.header;
    if (type !== EVENT.reportQualified || held.has(entity)) continue;
    if (first.has(entity) || !authority.allows(event, "qualify_reports")) {
      continue;
    }
    first.set(entity, event);
  }
  return [...first.values()];
}

/**
 * What each Report's reporter last said of the help (ADR-023, decision 13). A Marshal
 * records the Deed on it and holds no `report.submitted`, so the machine skipped the
 * feedback for want of the Report: such a reader takes what the Keep admitted, and
 * `served` names those events.
 */
export function feedbackOf(
  ordered: readonly SignedEvent[],
  skipped: { readonly [eventId: string]: string },
): { helped: Map<string, string>; served: SignedEvent[] } {
  const held = new Set(
    ordered
      .filter((event) => event.header.type === EVENT.reportSubmitted)
      .map((event) => event.header.entity),
  );
  const helped = new Map<string, string>();
  const served: SignedEvent[] = [];
  for (const event of ordered) {
    const { type, entity } = event.header;
    const answer = event.payload?.helped;
    if (type !== EVENT.reportFeedback || typeof answer !== "string") continue;
    if (held.has(entity) && Object.hasOwn(skipped, event.id)) continue;
    if (!held.has(entity)) served.push(event);
    helped.set(entity, answer);
  }
  return { helped, served };
}

/** The text entries of a payload map; anything else in it is ignored. */
export function textsOf(value: unknown): { [field: string]: string } {
  const fields: { [field: string]: string } = {};
  if (typeof value !== "object" || value === null) return fields;
  for (const [field, text] of Object.entries(value)) {
    if (typeof text === "string") fields[field] = text;
  }
  return fields;
}

function refusal(
  event: SignedEvent,
  authority: Pick<Authority, "allows">,
  named: Qualification | undefined,
): CallSkip | null {
  const { scope, author } = event.header;
  // A Call needs a Chapter to dispatch it (ADR-022, decision 9).
  if (foundingKeyOf(scope) === null) return "not_a_circle";
  if (!authority.allows(event, "qualify_reports")) return "unauthorized";
  if (named === undefined) return "unqualified";
  const report = event.payload?.report;
  const isSameReport = event.payload === null || report === named.report;
  return named.author === author && isSameReport ? null : "superseded";
}

/**
 * `accepted` holds the `report.qualified` events the Report machine applied. A Call
 * stands only while one of them names it and the same Warden signed both, so two
 * Wardens qualifying one Report leave one Call. The rule reads the final set of
 * qualifications, not their position, so it does not depend on which of the two
 * events sorts first.
 */
export function reduceCalls(
  ordered: readonly SignedEvent[],
  authority: Pick<Authority, "allows">,
  accepted: readonly SignedEvent[],
  skip: (event: SignedEvent, reason: CallSkip) => void,
): { [entity: string]: CallState } {
  const byCall = qualifications(accepted);
  const calls = new Map<string, CallState>();
  for (const event of ordered) {
    if (event.header.type !== EVENT.callOpened) continue;
    const { entity, author, created_at } = event.header;
    const named = byCall.get(entity);
    const reason = refusal(event, authority, named);
    if (reason !== null || named === undefined) {
      skip(event, reason ?? "unqualified");
    } else if (calls.has(entity)) {
      skip(event, "superseded");
    } else {
      calls.set(entity, {
        status: "open",
        outcome: null,
        taken: 0,
        helped: null,
        creator: author,
        report: named.report,
        fields: textsOf(event.payload?.fields),
        opened: created_at,
        removed: event.payload === null,
      });
    }
  }
  return Object.fromEntries(calls);
}

/** Each Call with its closure, the places taken and the feedback laid over it. */
export function withClosures(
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
