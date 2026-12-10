import { expect, test } from "vitest";
import { entityId, saltFor } from "../testing/fixtures.ts";
import { stampIsValid, workStamp } from "./stamp.ts";

const SALT = saltFor("stamp");
const EVENT_ID = entityId("stamped").repeat(2);
const BITS = 10;

test("a worked stamp is valid for its event, salt and difficulty only", () => {
  const stamp = workStamp(SALT, EVENT_ID, BITS);
  expect(stampIsValid(stamp, EVENT_ID, BITS)).toBe(true);
  expect(stampIsValid(stamp, entityId("other").repeat(2), BITS)).toBe(false);
  expect(
    stampIsValid({ ...stamp, salt: saltFor("other") }, EVENT_ID, BITS),
  ).toBe(false);
  // 22 more bits by chance is one in four million.
  expect(stampIsValid(stamp, EVENT_ID, BITS + 22)).toBe(false);
});

test("a counter that is not a count is refused", () => {
  for (const counter of [-1, 0.5, Number.NaN, Number.MAX_VALUE]) {
    expect(stampIsValid({ salt: SALT, counter }, EVENT_ID, 0)).toBe(false);
  }
});

test("no work is needed at zero bits", () => {
  expect(workStamp(SALT, EVENT_ID, 0).counter).toBe(0);
});

test("reports how fast this runtime works a stamp", () => {
  // A fixed amount of work, so runtimes compare: 2^16 hashes at an unreachable target.
  const HASHES = 65_536;
  const started = performance.now();
  for (let counter = 0; counter < HASHES; counter += 1) {
    stampIsValid({ salt: SALT, counter }, EVENT_ID, 256);
  }
  const ms = performance.now() - started;
  const perSecond = Math.round((HASHES / ms) * 1000);
  console.log("STAMP-RATE", JSON.stringify({ hashes: HASHES, perSecond }));
  expect(perSecond).toBeGreaterThan(0);
});
