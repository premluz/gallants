// A Steward's overview figures (ADR-028, decision 14), counted on the device from the
// audit headers and the Deeds every member is served, with small cells hidden by the
// protocol's one function (REQ-132). A Report's state is its latest step.
import {
  type DeedState,
  EVENT,
  type SignedEvent,
  SMALLEST_SHOWN,
  shownCount,
} from "@gallants/protocol";
import type { Overview } from "./auditMessages.ts";

export const DEED_WINDOW_MS = 30 * 86_400_000;
const REPORT_PREFIX = "report.";

function byEntity(headers: readonly SignedEvent[]) {
  const steps = new Map<string, SignedEvent[]>();
  for (const event of headers) {
    if (!event.header.type.startsWith(REPORT_PREFIX)) continue;
    const list = steps.get(event.header.entity) ?? [];
    list.push(event);
    steps.set(event.header.entity, list);
  }
  return [...steps.values()];
}

function statesOf(reports: readonly SignedEvent[][]): Overview["reports"] {
  const counts = new Map<string, number>();
  for (const steps of reports) {
    const state = steps.at(-1)?.header.type;
    if (state !== undefined) counts.set(state, (counts.get(state) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([state, count]) => ({ state, count: shownCount(count) }));
}

function median(values: readonly number[]): number | "fewer_than_5" {
  if (values.length < SMALLEST_SHOWN) return "fewer_than_5";
  const sorted = [...values].sort((a, b) => a - b);
  const at = (index: number): number => {
    const value = sorted[index];
    if (value === undefined) throw new RangeError(`no value at ${index}`);
    return value;
  };
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return at(middle);
  return (at(middle - 1) + at(middle)) / 2;
}

function firstAssessments(reports: readonly SignedEvent[][]): number[] {
  return reports.flatMap((steps) => {
    const submitted = steps.find(
      (e) => e.header.type === EVENT.reportSubmitted,
    );
    const assessed = steps.find((e) => e.header.type === EVENT.reportAssessed);
    if (submitted === undefined || assessed === undefined) return [];
    return [assessed.header.created_at - submitted.header.created_at];
  });
}

/** `headers` in protocol order, as the device keeps them. */
export function overviewOf(
  scope: string,
  headers: readonly SignedEvent[],
  deeds: readonly DeedState[],
  now: number,
): Overview {
  const reports = byEntity(headers);
  const closed = new Set(
    headers
      .filter((e) => e.header.type === EVENT.callClosed)
      .map((e) => e.header.entity),
  );
  const recent = deeds.filter((deed) => deed.recorded >= now - DEED_WINDOW_MS);
  return {
    scope,
    reports: statesOf(reports),
    firstAssessment: median(firstAssessments(reports)),
    callsClosed: shownCount(closed.size),
    gallantsWithDeed: shownCount(new Set(recent.map((d) => d.gallant)).size),
  };
}
