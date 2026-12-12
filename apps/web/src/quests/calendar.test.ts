// RFC 5545 for a Muster's calendar file: escaping, folding and the place only when
// shown. The Muster is invented.
import { expect, test } from "vitest";
import type { QuestItem } from "../store/questMessages.ts";
import { escapeText, foldLine, musterCalendar, utcStamp } from "./calendar.ts";

const MUSTER: QuestItem = {
  entity: "ab".repeat(16),
  event: "cd".repeat(32),
  kind: "muster",
  scope: "circle:invented",
  title: "Harvest, then supper; all welcome",
  description: "Bring gloves\nand a basket",
  crafts: [],
  cell: "u33dc",
  starts: Date.UTC(2026, 11, 12, 9, 0),
  hasPlaces: true,
  ends: null,
  zone: "Europe/Berlin",
  quest: null,
  capacity: 0,
  published: true,
  listed: false,
  asked: false,
  outcome: null,
  cancelled: false,
  isOrganizer: false,
  places: 0,
  waiting: 0,
  seat: "place",
  answer: "going",
  place: null,
  lamport: 1,
};

test("text is escaped and long lines fold at 75 octets, whole characters only", () => {
  expect(escapeText("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
  const folded = foldLine(`SUMMARY:${"é".repeat(60)}`);
  const lines = folded.split("\r\n");
  expect(lines.length).toBeGreaterThan(1);
  for (const line of lines) {
    expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  }
  expect(lines.slice(1).every((line) => line.startsWith(" "))).toBe(true);
  expect(
    lines.map((line, n) => (n === 0 ? line : line.slice(1))).join(""),
  ).toBe(`SUMMARY:${"é".repeat(60)}`);
});

test("a Muster's file holds its start in UTC, and its place only when shown", () => {
  const ics = musterCalendar(MUSTER, Date.UTC(2026, 11, 11));
  expect(ics).toContain(`DTSTART:${utcStamp(MUSTER.starts ?? 0)}`);
  expect(ics).toContain("DTSTART:20261212T090000Z");
  expect(ics).toContain("SUMMARY:Harvest\\, then supper\\; all welcome");
  expect(ics).not.toContain("LOCATION");
  expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  const placed = {
    ...MUSTER,
    place: { address: "1 Invented Lane", point: "u33dc0b1x" },
  };
  expect(musterCalendar(placed, 0)).toContain("LOCATION:1 Invented Lane");
  expect(() => musterCalendar({ ...MUSTER, kind: "quest" }, 0)).toThrow();
});
