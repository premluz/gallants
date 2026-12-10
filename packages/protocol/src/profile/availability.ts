// How availability is read from profile and card fields (SPEC-007, REQ-069). Each
// weekday is its own field, so two devices changing different days merge cleanly, and
// each switch is one field, so flipping it is one small event.
import { AVAILABILITY_FIELD_PREFIX } from "./fields.ts";

export const WEEK_DAYS = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
] as const;
export type WeekDay = (typeof WEEK_DAYS)[number];

export const DAY_PARTS = ["morning", "afternoon", "evening"] as const;
export type DayPart = (typeof DAY_PARTS)[number];

export type WeeklyPattern = { readonly [day in WeekDay]: readonly DayPart[] };

export interface Availability {
  /** The instant "available now" was switched on (ISO 8601); null while it is off. */
  nowSince: string | null;
  /** The first day back, YYYY-MM-DD in the member's own calendar; null when not set. */
  awayUntil: string | null;
  week: WeeklyPattern;
}

const PREFIX = AVAILABILITY_FIELD_PREFIX;
export const NOW_FIELD = `${PREFIX}now`;
export const AWAY_FIELD = `${PREFIX}away_until`;
export const PART_SEPARATOR = ",";
// Fields are never deleted (SPEC-007): a switch turned off is written empty.
export const UNSET = "";
const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isCalendarDate(value: string): boolean {
  return CALENDAR_DATE.test(value);
}

export function dayField(day: WeekDay): string {
  return PREFIX + day;
}

function isDayPart(value: string): value is DayPart {
  return (DAY_PARTS as readonly string[]).includes(value);
}

/** In the list's own order whatever order they were picked in, so equal sets compare equal. */
export function orderedParts(parts: readonly string[]): DayPart[] {
  return DAY_PARTS.filter((part) => parts.includes(part));
}

export function patternOf(
  partsOf: (day: WeekDay) => readonly string[],
): WeeklyPattern {
  const [mon, tue, wed, thu, fri, sat, sun] = WEEK_DAYS.map((day) =>
    orderedParts(partsOf(day)),
  );
  return {
    mon: mon ?? [],
    tue: tue ?? [],
    wed: wed ?? [],
    thu: thu ?? [],
    fri: fri ?? [],
    sat: sat ?? [],
    sun: sun ?? [],
  };
}

export const EMPTY_WEEK: WeeklyPattern = patternOf(() => []);

/** Values this version does not understand read as unset, never as an error. */
export function summarizeAvailability(fields: {
  readonly [name: string]: string;
}): Availability {
  const now = fields[NOW_FIELD] ?? UNSET;
  const away = fields[AWAY_FIELD] ?? UNSET;
  return {
    nowSince: Number.isNaN(Date.parse(now)) ? null : now,
    awayUntil: isCalendarDate(away) ? away : null,
    week: patternOf((day) =>
      (fields[dayField(day)] ?? UNSET).split(PART_SEPARATOR).filter(isDayPart),
    ),
  };
}
