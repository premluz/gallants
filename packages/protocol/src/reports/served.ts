// A Report as its creator sees it from outside the Circle (ADR-021, decision 7).

import type { SignedEvent } from "../envelope.ts";
import { orderedUnique } from "../order.ts";
import { honorRedactions } from "../redaction.ts";
import { runMachine } from "../reducers/machine.ts";
import { REPORT_MACHINE } from "../reducers/workflows.ts";
import { type ReportRecord, type ReportStep, reportRecords } from "./record.ts";

export type { ReportStep };

export type ServedReport = {
  status: string;
  steps: ReportStep[];
  /** Where the Report was passed on to, for the reader to follow (ADR-022). */
  moved: ReportRecord["moved"];
};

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
  const applied = ordered.filter((event) => !skipped.has(event.id));
  const record = reportRecords(applied)[entity];
  if (state === undefined || record === undefined) return null;
  return { status: state.status, steps: record.steps, moved: record.moved };
}
