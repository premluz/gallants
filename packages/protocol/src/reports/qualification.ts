// What a Warden adds to a Report and the Call a qualification opens (ADR-022,
// decisions 1 and 2). Checked with the envelope, like the form itself.

import { isRecord } from "../canonical.ts";
import { REPORT_SUBJECTS, REPORT_TIMES } from "./form.ts";

export const URGENCIES = ["high", "normal", "low"] as const;
export type Urgency = (typeof URGENCIES)[number];
export const SENSITIVE_MARKS = ["yes", "no"] as const;
export const MAX_GALLANTS = 20;

/** Fields a Call cannot be dispatched without. */
export const CALL_REQUIRED = [
  "crafts",
  "gallants",
  "description",
  "place",
  "cell",
  "when",
  "contact",
  "urgency",
  "sensitive",
] as const;

/** Fields a Call may leave out. A Marshal needs no others of the Report (REQ-040). */
export const CALL_OPTIONAL = [
  // A language the person in need speaks, for matching (ADR-023, decision 7).
  "language",
  "point",
  "when_detail",
  "contact_time",
  "notes",
] as const;

export type CallForm = Readonly<
  Record<(typeof CALL_REQUIRED)[number], string> &
    Partial<Record<(typeof CALL_OPTIONAL)[number], string>>
>;

const CELL = /^[0-9bcdefghjkmnpqrstuvwxyz]+$/;
const COUNT = /^[1-9][0-9]?$/;

function isTextMap(value: unknown): value is Record<string, string> {
  return (
    isRecord(value) &&
    Object.values(value).every((item) => typeof item === "string")
  );
}

/** A field with a fixed list of values holds one of them; any other field is free. */
const CHOICES: Readonly<Record<string, readonly string[]>> = {
  urgency: URGENCIES,
  sensitive: SENSITIVE_MARKS,
  subject: REPORT_SUBJECTS,
  when: REPORT_TIMES,
};

function isWithinLists(fields: Record<string, string>): boolean {
  const { gallants, cell } = fields;
  if (gallants !== undefined) {
    if (!COUNT.test(gallants) || Number(gallants) > MAX_GALLANTS) return false;
  }
  if (cell !== undefined && !CELL.test(cell)) return false;
  return Object.entries(CHOICES).every(([field, options]) => {
    const value = fields[field];
    return value === undefined || options.includes(value);
  });
}

/** A text map naming at least one field, each choice within its list. */
export function isAssessment(value: unknown): boolean {
  return (
    isTextMap(value) && Object.keys(value).length > 0 && isWithinLists(value)
  );
}

/** A text map with every field a Marshal needs filled. */
export function isCallForm(value: unknown): boolean {
  if (!isTextMap(value) || !isWithinLists(value)) return false;
  return CALL_REQUIRED.every((field) => (value[field] ?? "").trim() !== "");
}

/**
 * The Call a Warden opens from a Report as assessed. Unset marks take their defaults:
 * the reported craft, one Gallant, normal urgency, not sensitive.
 */
export function callFormOf(assessed: Readonly<Record<string, string>>) {
  const form: Record<string, string> = {
    crafts: assessed.crafts ?? assessed.craft ?? "",
    gallants: assessed.gallants ?? "1",
    urgency: assessed.urgency ?? "normal",
    sensitive: assessed.sensitive ?? "no",
  };
  for (const field of [...CALL_REQUIRED, ...CALL_OPTIONAL]) {
    const value = assessed[field];
    if (value !== undefined && form[field] === undefined) form[field] = value;
  }
  return form;
}
