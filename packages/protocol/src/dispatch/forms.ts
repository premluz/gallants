// What dispatch events carry (ADR-023, decisions 8, 10, 13 and 14): the redacted
// summary a Summons shows a candidate, and the brief a confirmation hands a Gallant.
import { isRecord } from "../canonical.ts";

/** All a candidate learns before accepting (REQ-080): no description, no address. */
export const SUMMARY_REQUIRED = [
  "crafts",
  "cell",
  "when",
  "urgency",
  "sensitive",
] as const;
export const SUMMARY_OPTIONAL = ["when_detail"] as const;

/** What a confirmed Gallant needs to go and help (REQ-089). */
export const BRIEF_REQUIRED = ["description", "place", "contact"] as const;
export const BRIEF_OPTIONAL = ["point", "contact_time", "notes"] as const;

export const CALL_OUTCOMES = ["done", "cancelled", "unmet"] as const;
export type CallOutcome = (typeof CALL_OUTCOMES)[number];

const ANSWERS = ["yes", "no"] as const;

type Fields = Readonly<Record<string, string>>;

function isExactly(
  value: unknown,
  required: readonly string[],
  optional: readonly string[],
): boolean {
  if (!isRecord(value)) return false;
  const allowed = new Set([...required, ...optional]);
  return (
    Object.entries(value).every(
      ([field, text]) => typeof text === "string" && allowed.has(field),
    ) &&
    required.every((field) => {
      const text = value[field];
      return typeof text === "string" && text.trim() !== "";
    })
  );
}

/** A summary with every required field and no field beyond the list. */
export function isSummary(value: unknown): boolean {
  return isExactly(value, SUMMARY_REQUIRED, SUMMARY_OPTIONAL);
}

export function isBrief(value: unknown): boolean {
  return isExactly(value, BRIEF_REQUIRED, BRIEF_OPTIONAL);
}

export function isCallOutcome(value: unknown): value is CallOutcome {
  return CALL_OUTCOMES.some((outcome) => outcome === value);
}

export function isAnswer(value: unknown): boolean {
  return ANSWERS.some((answer) => answer === value);
}

/** A time on someone's clock, in milliseconds; advisory wherever it is read. */
export function isTime(value: unknown): boolean {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function pick(from: Fields, fields: readonly string[]) {
  const picked: Record<string, string> = {};
  for (const field of fields) {
    const value = from[field];
    if (value !== undefined && value !== "") picked[field] = value;
  }
  return picked;
}

const DEFAULT_PLACES = 1;

/** How many Gallants a Call needs, from its `gallants` field; one when it says none. */
export function placesOf(call: Fields): number {
  const count = Number(call.gallants);
  return Number.isInteger(count) && count > 0 ? count : DEFAULT_PLACES;
}

/** The summary of a Call for its Summons. */
export function summaryOf(call: Fields): Record<string, string> {
  return pick(call, [...SUMMARY_REQUIRED, ...SUMMARY_OPTIONAL]);
}

/** The brief of a Call for a confirmation. */
export function briefOf(call: Fields): Record<string, string> {
  return pick(call, [...BRIEF_REQUIRED, ...BRIEF_OPTIONAL]);
}
