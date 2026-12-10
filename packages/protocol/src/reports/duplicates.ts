// Reports that may be about the same need (REQ-082; ADR-022, decision 6). Advice for a
// Warden: nothing here is a reducer rule and nothing is merged without one.

import { normalizeContact } from "./contact.ts";

export const DUPLICATE_WINDOW_MS = 72 * 60 * 60 * 1000;
/** The share of the shorter description's words the other must also use. */
export const SHARED_WORDS = 0.5;
/** Shorter descriptions say too little to compare by words. */
const MIN_WORDS = 3;
const UNDECIDED: ReadonlySet<string> = new Set([
  "submitted",
  "in_review",
  "needs_info",
]);
const NOT_A_WORD = /[^\p{L}\p{N}]+/u;

export type DuplicateReason = "contact" | "place_and_craft" | "description";

/** What the check reads of a Report: its assessed fields and when it was written. */
export type Comparable = {
  entity: string;
  status: string;
  written: number;
  fields: Readonly<Record<string, string>>;
};

export type Duplicate = {
  /** The two entities, the one written first named first. */
  pair: [string, string];
  reasons: DuplicateReason[];
};

function wordsOf(description: string): Set<string> {
  return new Set(
    description
      .toLowerCase()
      .split(NOT_A_WORD)
      .filter((word) => word !== ""),
  );
}

function shareWords(a: string, b: string): boolean {
  const [fewer, more] = [wordsOf(a), wordsOf(b)].sort(
    (x, y) => x.size - y.size,
  );
  if (fewer === undefined || more === undefined) return false;
  if (fewer.size < MIN_WORDS) return false;
  const shared = [...fewer].filter((word) => more.has(word)).length;
  return shared / fewer.size >= SHARED_WORDS;
}

function reasonsFor(a: Comparable, b: Comparable): DuplicateReason[] {
  const [one, other] = [a.fields, b.fields];
  const contact = normalizeContact(one.contact ?? "");
  const checks: [boolean, DuplicateReason][] = [
    [
      contact !== "" && contact === normalizeContact(other.contact ?? ""),
      "contact",
    ],
    [
      one.cell !== undefined &&
        one.cell === other.cell &&
        one.craft === other.craft,
      "place_and_craft",
    ],
    [shareWords(one.description ?? "", other.description ?? ""), "description"],
  ];
  return checks.filter(([holds]) => holds).map(([, reason]) => reason);
}

/** Pairs of undecided Reports written within the window that look alike. */
export function reportDuplicates(reports: readonly Comparable[]): Duplicate[] {
  const open = reports
    .filter((report) => UNDECIDED.has(report.status))
    .sort(
      (a, b) => a.written - b.written || a.entity.localeCompare(b.entity, "en"),
    );
  const found: Duplicate[] = [];
  open.forEach((first, index) => {
    for (const second of open.slice(index + 1)) {
      if (second.written - first.written > DUPLICATE_WINDOW_MS) break;
      const reasons = reasonsFor(first, second);
      if (reasons.length > 0) {
        found.push({ pair: [first.entity, second.entity], reasons });
      }
    }
  });
  return found;
}
