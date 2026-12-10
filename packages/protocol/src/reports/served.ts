// A Report as its creator sees it from outside the Circle (ADR-021, decision 7).

import type { SignedEvent } from "../envelope.ts";
import { orderedUnique } from "../order.ts";
import { honorRedactions } from "../redaction.ts";
import { runMachine } from "../reducers/machine.ts";
import { REPORT_MACHINE } from "../reducers/workflows.ts";

/** One step of a Report's log, with the text its author wrote for the reader. */
export type ReportStep = {
  /** The event's id. */
  id: string;
  type: string;
  author: string;
  /** The author's clock, advisory only. */
  at: number;
  text: string | null;
};

export type ServedReport = { status: string; steps: ReportStep[] };

const STEP_TEXT_FIELDS = ["question", "info", "reason", "to"] as const;

function textOf(event: SignedEvent): string | null {
  for (const field of STEP_TEXT_FIELDS) {
    const value = event.payload?.[field];
    if (typeof value === "string") return value;
  }
  return null;
}

/**
 * The state of one Report from the events a Keep served its creator. A creator outside
 * the Circle holds none of its grants, so a Warden's right to a step cannot be checked
 * here: the Keep refused unauthorized steps on arrival, and this reader takes the ones
 * it was served. Inside the Circle use `reduceEvents`, which checks every grant.
 */
export function reportAsServed(
  events: readonly SignedEvent[],
  entity: string,
): ServedReport | null {
  const ordered = honorRedactions(orderedUnique(events)).filter(
    (event) =>
      event.header.entity === entity &&
      Object.hasOwn(REPORT_MACHINE.steps, event.header.type),
  );
  const skipped = new Set<string>();
  const states = runMachine(
    ordered,
    REPORT_MACHINE,
    { allows: () => true },
    (event) => skipped.add(event.id),
  );
  const state = states[entity];
  if (state === undefined) return null;
  return {
    status: state.status,
    steps: ordered
      .filter((event) => !skipped.has(event.id))
      .map((event) => ({
        id: event.id,
        type: event.header.type,
        author: event.header.author,
        at: event.header.created_at,
        text: textOf(event),
      })),
  };
}
