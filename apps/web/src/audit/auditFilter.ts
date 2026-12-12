// Filters the audit log by who, what, when and item (ADR-028, decision 7), on the
// device, over what last synced.
import type { AuditEntry } from "../store/auditMessages.ts";

const DAY_MS = 86_400_000;

/** How far back "since" reaches, in days; null is any time. */
export const SINCE_DAYS = [1, 7, 30] as const;

export type AuditFilter = {
  who: string | null;
  what: string | null;
  sinceDays: number | null;
  /** Part of an item's id; empty matches every item. */
  entity: string;
};

export const NO_FILTER: AuditFilter = {
  who: null,
  what: null,
  sinceDays: null,
  entity: "",
};

export function filterEntries(
  entries: readonly AuditEntry[],
  filter: AuditFilter,
  now: number,
): AuditEntry[] {
  const from =
    filter.sinceDays === null ? null : now - filter.sinceDays * DAY_MS;
  const entity = filter.entity.trim().toLowerCase();
  return entries.filter(
    (entry) =>
      (filter.who === null || entry.author === filter.who) &&
      (filter.what === null || entry.type === filter.what) &&
      (from === null || entry.createdAt >= from) &&
      entry.entity.includes(entity),
  );
}
