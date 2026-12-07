import { expect, test } from "vitest";
import {
  availabilityFields,
  awayUntilOn,
  calendarDate,
  dayAfter,
  EMPTY_WEEK,
  summarizeAvailability,
} from "./availabilityFields.ts";

const NOW = Date.UTC(2027, 0, 15, 9, 30);
const NOTHING = summarizeAvailability({});

test("a profile without availability fields reads as nothing set", () => {
  expect(NOTHING).toEqual({
    nowSince: null,
    awayUntil: null,
    week: EMPTY_WEEK,
  });
});

test("available now is one field holding the instant it went on, and empty when off", () => {
  const on = availabilityFields(NOTHING, { kind: "now", isOn: true }, NOW);
  expect(on).toEqual({ "availability:now": "2027-01-15T09:30:00.000Z" });
  const current = summarizeAvailability(on);
  expect(current.nowSince).toBe("2027-01-15T09:30:00.000Z");

  expect(
    availabilityFields(current, { kind: "now", isOn: true }, NOW + 1),
  ).toEqual({});
  const off = availabilityFields(current, { kind: "now", isOn: false }, NOW);
  expect(off).toEqual({ "availability:now": "" });
  expect(summarizeAvailability({ ...on, ...off }).nowSince).toBeNull();
});

test("away until is one field holding a calendar date, and empty when cleared", () => {
  const set = availabilityFields(
    NOTHING,
    { kind: "away", until: "2027-02-01" },
    NOW,
  );
  expect(set).toEqual({ "availability:away_until": "2027-02-01" });
  const current = summarizeAvailability(set);
  expect(
    availabilityFields(current, { kind: "away", until: "2027-02-01" }, NOW),
  ).toEqual({});
  expect(
    availabilityFields(current, { kind: "away", until: null }, NOW),
  ).toEqual({ "availability:away_until": "" });
  expect(() =>
    availabilityFields(NOTHING, { kind: "away", until: "next week" }, NOW),
  ).toThrow(/not a calendar date/);
});

test("a weekly pattern writes only the days that changed, parts in a fixed order", () => {
  const week = {
    ...EMPTY_WEEK,
    mon: ["evening", "morning"],
    sat: ["afternoon"],
  } as const;
  const first = availabilityFields(NOTHING, { kind: "week", week }, NOW);
  expect(first).toEqual({
    "availability:mon": "morning,evening",
    "availability:sat": "afternoon",
  });
  const current = summarizeAvailability(first);
  expect(current.week.mon).toEqual(["morning", "evening"]);

  const next = { ...current.week, sat: [], sun: ["morning"] } as const;
  expect(
    availabilityFields(current, { kind: "week", week: next }, NOW),
  ).toEqual({ "availability:sat": "", "availability:sun": "morning" });
  expect(
    availabilityFields(current, { kind: "week", week: current.week }, NOW),
  ).toEqual({});
});

test("values from another version read as unset", () => {
  const read = summarizeAvailability({
    "availability:now": "yes",
    "availability:away_until": "soon",
    "availability:tue": "dawn,evening",
  });
  expect(read.nowSince).toBeNull();
  expect(read.awayUntil).toBeNull();
  expect(read.week.tue).toEqual(["evening"]);
});

test("away holds until the day of return on the member's own calendar", () => {
  const away = { ...NOTHING, awayUntil: "2027-02-01" };
  expect(awayUntilOn(away, new Date(2027, 0, 31))).toBe("2027-02-01");
  expect(awayUntilOn(away, new Date(2027, 1, 1))).toBeNull();
  expect(awayUntilOn(NOTHING, new Date(2027, 0, 31))).toBeNull();
  expect(calendarDate(dayAfter(new Date(2027, 0, 31, 23, 59)))).toBe(
    "2027-02-01",
  );
});
