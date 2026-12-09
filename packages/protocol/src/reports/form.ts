// The Report form as a payload (SPEC-008; ADR-021, decision 3). Checked with the
// envelope, so a Report missing what a Warden needs never enters a log.

import { isRecord } from "../canonical.ts";

export const REPORT_SUBJECTS = ["self", "other"] as const;
export const REPORT_TIMES = ["now", "by", "recurring"] as const;

/** Fields a Report cannot be qualified without. */
export const REPORT_REQUIRED = [
  "subject",
  "craft",
  "description",
  "place",
  "cell",
  "when",
  "contact",
] as const;

/** Fields the form may leave out. Readers ignore any field not listed in either. */
export const REPORT_OPTIONAL = [
  "subject_knows",
  "point",
  "when_detail",
  "contact_time",
  "reporter_contact",
  "notes",
] as const;

export type ReportField =
  | (typeof REPORT_REQUIRED)[number]
  | (typeof REPORT_OPTIONAL)[number];

export type ReportForm = Readonly<
  Record<(typeof REPORT_REQUIRED)[number], string> &
    Partial<Record<(typeof REPORT_OPTIONAL)[number], string>>
>;

const CELL = /^[0-9bcdefghjkmnpqrstuvwxyz]+$/;

function isOneOf(options: readonly string[], value: unknown): boolean {
  return typeof value === "string" && options.includes(value);
}

/** A text map with every required field filled and the choices within their lists. */
export function isReportForm(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (!Object.values(value).every((item) => typeof item === "string")) {
    return false;
  }
  const filled = REPORT_REQUIRED.every((field) => {
    const text = value[field];
    return typeof text === "string" && text.trim() !== "";
  });
  return (
    filled &&
    isOneOf(REPORT_SUBJECTS, value.subject) &&
    isOneOf(REPORT_TIMES, value.when) &&
    typeof value.cell === "string" &&
    CELL.test(value.cell)
  );
}
