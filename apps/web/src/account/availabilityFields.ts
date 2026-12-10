// How availability is written into `profile.set` events (SPEC-007, REQ-069); how it is
// read is the protocol's, so a Marshal's matching reads it the same way.
import {
  type Availability,
  AWAY_FIELD,
  dayField,
  isCalendarDate,
  NOW_FIELD,
  PART_SEPARATOR,
  patternOf,
  UNSET,
  WEEK_DAYS,
  type WeeklyPattern,
} from "@gallants/protocol";

export {
  type Availability,
  DAY_PARTS,
  type DayPart,
  EMPTY_WEEK,
  isCalendarDate,
  orderedParts,
  summarizeAvailability,
  WEEK_DAYS,
  type WeekDay,
  type WeeklyPattern,
} from "@gallants/protocol";

const DATE_PART_WIDTH = 2;

export type AvailabilityChange =
  | { kind: "now"; isOn: boolean }
  | { kind: "away"; until: string | null }
  | { kind: "week"; week: WeeklyPattern };

function switchFields(
  current: Availability,
  change: Exclude<AvailabilityChange, { kind: "week" }>,
  now: number,
): { [name: string]: string } {
  if (change.kind === "now") {
    const isOn = current.nowSince !== null;
    if (change.isOn === isOn) return {};
    return { [NOW_FIELD]: change.isOn ? new Date(now).toISOString() : UNSET };
  }
  if (change.until !== null && !isCalendarDate(change.until)) {
    throw new Error(`Availability: "${change.until}" is not a calendar date`);
  }
  if (change.until === current.awayUntil) return {};
  return { [AWAY_FIELD]: change.until ?? UNSET };
}

/** Only the fields that differ; `now` stamps the moment "available now" goes on. */
export function availabilityFields(
  current: Availability,
  change: AvailabilityChange,
  now: number,
): { [name: string]: string } {
  if (change.kind !== "week") return switchFields(current, change, now);
  const wanted = patternOf((day) => change.week[day]);
  return Object.fromEntries(
    WEEK_DAYS.flatMap((day) => {
      const value = wanted[day].join(PART_SEPARATOR);
      return value === current.week[day].join(PART_SEPARATOR)
        ? []
        : [[dayField(day), value]];
    }),
  );
}

/** The date on the member's own calendar, which is what "away until" is set against. */
export function calendarDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(DATE_PART_WIDTH, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function dayAfter(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
}

/** The day the member returns, while it is still ahead; null once it has come. */
export function awayUntilOn(
  availability: Availability,
  today: Date,
): string | null {
  const { awayUntil } = availability;
  return awayUntil !== null && awayUntil > calendarDate(today)
    ? awayUntil
    : null;
}
