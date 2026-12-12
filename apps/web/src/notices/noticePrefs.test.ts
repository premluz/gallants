// ADR-029, decision 9: quiet hours crossing midnight, a Summons breaking them only when
// allowed, the types that may wake a device, and a malformed record refused.
import { expect, test } from "vitest";
import {
  DEFAULT_PREFS,
  inQuietHours,
  isQuietWake,
  parsePrefs,
  wakeTypes,
} from "./noticePrefs.ts";

const NIGHT = { start: "22:00", end: "07:00" };
const at = (hours: number, minutes = 0) => new Date(2026, 0, 1, hours, minutes);

test("quiet hours may cross midnight", () => {
  expect(inQuietHours(NIGHT, at(23))).toBe(true);
  expect(inQuietHours(NIGHT, at(6, 59))).toBe(true);
  expect(inQuietHours(NIGHT, at(7))).toBe(false);
  expect(inQuietHours({ start: "13:00", end: "14:00" }, at(13, 30))).toBe(true);
  expect(inQuietHours(null, at(23))).toBe(false);
});

test("a Summons breaks quiet hours only when the member allowed it", () => {
  const night = { ...DEFAULT_PREFS, quietHours: NIGHT };
  expect(isQuietWake(night, "summons", at(23))).toBe(true);
  const allowed = { ...night, summonsBreaksQuiet: true };
  expect(isQuietWake(allowed, "summons", at(23))).toBe(false);
  expect(isQuietWake(allowed, "quest_update", at(23))).toBe(true);
  expect(isQuietWake(allowed, "quest_update", at(12))).toBe(false);
});

test("a type quiet wherever it is not off arrives quiet", () => {
  const byCircle = {
    a: { role: "quiet" as const },
    b: { role: "off" as const },
  };
  const prefs = { ...DEFAULT_PREFS, byCircle };
  expect(isQuietWake(prefs, "role", at(12))).toBe(true);
  expect(isQuietWake(prefs, "membership", at(12))).toBe(false);
});

test("a type off in every Circle is not registered to wake", () => {
  const byCircle = { a: { role: "off" as const }, b: { role: "off" as const } };
  const prefs = { ...DEFAULT_PREFS, byCircle };
  expect(wakeTypes(prefs, ["a", "b"])).not.toContain("role");
  expect(wakeTypes(prefs, ["a", "b", "c"])).toContain("role");
  expect(wakeTypes(prefs, [])).toContain("role");
});

test("a malformed record is refused, a sound one read back whole", () => {
  const sound = {
    ...DEFAULT_PREFS,
    quietHours: NIGHT,
    byCircle: { a: { role: "quiet" } },
  };
  expect(parsePrefs(sound)).toEqual(sound);
  expect(() =>
    parsePrefs({ ...sound, quietHours: { start: "25:00", end: "07:00" } }),
  ).toThrow("HH:MM");
  expect(() =>
    parsePrefs({ ...sound, byCircle: { a: { role: "loud" } } }),
  ).toThrow("setting");
  expect(() => parsePrefs({ ...sound, isPushOn: "yes" })).toThrow("switch");
});
