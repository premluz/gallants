// Retention by rule (ADR-034, decisions 7 to 10; ADR-036): which entities of a scope
// have fallen due, so that every node erases the same payloads by its own clock. No
// one signs anything: the result follows from the signed log, the Charter and a time.
import type { CharterFields } from "./circles/charter.ts";
import type { SignedEvent } from "./envelope.ts";
import type { ScopeState } from "./reduce.ts";
import { EVENT } from "./schemas.ts";

const DAY_MS = 86_400_000;
export const RETENTION_FIELD = "retention_days";
/** The period a Steward may set, in days, and what holds until one does. */
export const RETENTION_DAYS = { fallback: 90, least: 30, most: 365 } as const;
const WHOLE_DAYS = /^\d{1,3}$/;

/** A decision that ends a Report without a Call (ADR-036, decision 4). */
const ENDINGS: Readonly<Record<string, string>> = {
  rejected: EVENT.reportRejected,
  referred: EVENT.reportReferred,
  withdrawn: EVENT.reportWithdrawn,
  transferred: EVENT.reportTransferred,
};

/** The Charter's period; a value outside the bounds counts as unset. */
export function retentionDaysOf(charter: CharterFields): number {
  const written = charter[RETENTION_FIELD];
  if (written === undefined || !WHOLE_DAYS.test(written)) {
    return RETENTION_DAYS.fallback;
  }
  const days = Number(written);
  const isAllowed = days >= RETENTION_DAYS.least && days <= RETENTION_DAYS.most;
  return isAllowed ? days : RETENTION_DAYS.fallback;
}

/** A closed Call's closing keeps its payload: an outcome and keys (decision 8). */
export const outlivesRetirement = (type: string): boolean =>
  type === EVENT.callClosed;

type Applied = readonly SignedEvent[];

/** The author's clock on the last applied event of this type on the entity. */
function timeOf(applied: Applied, entity: string, type: string): number | null {
  const times = applied
    .filter((e) => e.header.entity === entity && e.header.type === type)
    .map((e) => e.header.created_at);
  return times.length === 0 ? null : Math.max(...times);
}

function dueCalls(applied: Applied, state: ScopeState, limit: number) {
  const due: string[] = [];
  for (const [call, { status, report }] of Object.entries(state.calls)) {
    const closed = timeOf(applied, call, EVENT.callClosed);
    if (status === "closed" && closed !== null && closed <= limit) {
      due.push(call, report);
    }
  }
  return due;
}

function dueReports(applied: Applied, state: ScopeState, limit: number) {
  return Object.entries(state.reports)
    .filter(([report, { status }]) => {
      const ending = ENDINGS[status];
      if (ending === undefined) return false;
      const decided = timeOf(applied, report, ending);
      return decided !== null && decided <= limit;
    })
    .map(([report]) => report);
}

/** Reports merged into a due Report, and those merged into them (decision 5). */
function mergedInto(applied: Applied, due: ReadonlySet<string>): string[] {
  const found = new Set<string>();
  let isGrowing = true;
  while (isGrowing) {
    isGrowing = false;
    for (const { header, payload } of applied) {
      if (header.type !== EVENT.reportMerged || found.has(header.entity)) {
        continue;
      }
      const into = payload?.into;
      if (typeof into === "string" && (due.has(into) || found.has(into))) {
        found.add(header.entity);
        isGrowing = true;
      }
    }
  }
  return [...found];
}

/**
 * The entities whose events lose their payloads at `now`: each Call closed longer ago
 * than the Charter's period, its Report and Summonses, each Report ended without a
 * Call that long ago, and every Report merged into one of those. `state` is what
 * `events` reduce to. Sorted, so every node names the same list.
 */
export function dueEntities(
  events: readonly SignedEvent[],
  state: ScopeState,
  now: number,
): string[] {
  const limit = now - retentionDaysOf(state.charter) * DAY_MS;
  const applied = events.filter((e) => !Object.hasOwn(state.skipped, e.id));
  const due = new Set([
    ...dueCalls(applied, state, limit),
    ...dueReports(applied, state, limit),
  ]);
  for (const report of mergedInto(applied, due)) due.add(report);
  // From the events, not the state: a Summons this reader could not judge, such as
  // one to an assisting Fellowship's Gallant, holds the same personal payload.
  for (const { header, payload } of events) {
    const call = header.type === EVENT.summonsSent ? payload?.call : null;
    if (typeof call === "string" && due.has(call)) due.add(header.entity);
  }
  return [...due].sort();
}
