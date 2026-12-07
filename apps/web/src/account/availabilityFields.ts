// How availability is written into `profile.set` events (SPEC-007, REQ-069). Each
// weekday is its own field, so two devices changing different days merge cleanly, and
// each switch is one field, so flipping it is one small event.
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

export type AvailabilityChange =
  | { kind: "now"; isOn: boolean }
  | { kind: "away"; until: string | null }
  | { kind: "week"; week: WeeklyPattern };

const PREFIX = "availability:";
const NOW_FIELD = `${PREFIX}now`;
const AWAY_FIELD = `${PREFIX}away_until`;
const PART_SEPARATOR = ",";
// Fields are never deleted (SPEC-007): a switch turned off is written empty.
const UNSET = "";
const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_PART_WIDTH = 2;

export function isCalendarDate(value: string): boolean {
  return CALENDAR_DATE.test(value);
}

function dayField(day: WeekDay): string {
  return PREFIX + day;
}

function isDayPart(value: string): value is DayPart {
  return (DAY_PARTS as readonly string[]).includes(value);
}

/** In the list's own order whatever order they were picked in, so equal sets compare equal. */
export function orderedParts(parts: readonly string[]): DayPart[] {
  return DAY_PARTS.filter((part) => parts.includes(part));
}

function patternOf(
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
