// The order of the intake console and its duplicate flags (ADR-022, decisions 6 and
// 10). Pure, so the page and its tests read one rule.
import {
  type DuplicateReason,
  reportDuplicates,
  URGENCIES,
  type Urgency,
} from "@gallants/protocol";
import type { ReportView } from "../store/circleMessages.ts";

/** States a Warden still has work in. */
const WAITING: ReadonlySet<string> = new Set([
  "submitted",
  "in_review",
  "needs_info",
]);
const DEFAULT_URGENCY: Urgency = "normal";

export function isWaiting(report: Pick<ReportView, "status">): boolean {
  return WAITING.has(report.status);
}

export function urgencyOf(report: ReportView): Urgency {
  const marked = URGENCIES.find((level) => level === report.fields.urgency);
  return marked ?? DEFAULT_URGENCY;
}

/**
 * Reports waiting for a Warden first, by urgency then the time written, oldest first;
 * decided ones after them, newest first. The time is the reporter's clock, so ties
 * and missing times fall back to the entity id, which every device orders alike.
 */
export function queueOf(reports: readonly ReportView[]): ReportView[] {
  const rank = (report: ReportView) => URGENCIES.indexOf(urgencyOf(report));
  const byId = (a: ReportView, b: ReportView) =>
    a.entity < b.entity ? -1 : a.entity > b.entity ? 1 : 0;
  const waiting = reports
    .filter(isWaiting)
    .sort((a, b) => rank(a) - rank(b) || a.written - b.written || byId(a, b));
  const decided = reports
    .filter((report) => !isWaiting(report))
    .sort((a, b) => b.written - a.written || byId(a, b));
  return [...waiting, ...decided];
}

export type Lookalike = { entity: string; reasons: DuplicateReason[] };

/** For each waiting Report, the others it may duplicate (REQ-082). */
export function lookalikesOf(
  reports: readonly ReportView[],
): Map<string, Lookalike[]> {
  const found = new Map<string, Lookalike[]>();
  const add = (of: string, other: Lookalike) =>
    found.set(of, [...(found.get(of) ?? []), other]);
  for (const { pair, reasons } of reportDuplicates(reports)) {
    const [first, second] = pair;
    add(first, { entity: second, reasons });
    add(second, { entity: first, reasons });
  }
  return found;
}
