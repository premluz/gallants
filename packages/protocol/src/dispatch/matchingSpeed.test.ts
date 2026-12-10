// REQ-085 in Node.js: 2,000 invented members matched inside one second. A browser on
// a phone is slower; TASK-054 measures there.
import { expect, test } from "vitest";
import { neighborCells } from "../geo/geohash.ts";
import { seededRandom } from "../testing/fixtures.ts";
import { FAR, HERE, match, member, summons } from "../testing/matchFixtures.ts";

const MEMBERS = 2000;
const BUDGET_MS = 1000;
const RUNS = 5;
const SEED = 23;
/** How much of the invented Chapter has each trait. */
const SHARE = { second_craft: 0.5, pattern: 0.5, radius: 0.3, gallant: 0.7 };
const CONFIRMED_SHARE = 0.5;
const SUMMONED_SHARE = 0.2;
const ENOUGH_CANDIDATES = 100;

test("REQ-085: 2,000 invented members are matched in under a second", () => {
  const random = seededRandom(SEED);
  const cells = [HERE, ...neighborCells(HERE), FAR];
  const pick = <T>(items: readonly T[]) =>
    items[Math.floor(random() * items.length)] ?? items[0];
  const roster = Array.from({ length: MEMBERS }, (_, n) =>
    member(
      `member-${String(n).padStart(4, "0")}`,
      {
        area: pick(cells) ?? HERE,
        "craft:nursing": pick(["learning", "capable", "expert"]) ?? "capable",
        ...(random() < SHARE.second_craft
          ? { "craft:driving": "capable" }
          : {}),
        ...(random() < SHARE.pattern ? { "availability:fri": "morning" } : {}),
        ...(random() < SHARE.radius ? { radius: "25" } : {}),
      },
      {
        isGallant: random() < SHARE.gallant,
        confirmed: random() < CONFIRMED_SHARE ? ["nursing"] : [],
      },
    ),
  );
  const summonses = roster
    .filter(() => random() < SUMMONED_SHARE)
    .map(({ persona }) => summons(persona, "done"));
  const times: number[] = [];
  let result = match([]);
  for (let run = 0; run < RUNS; run += 1) {
    const started = performance.now();
    result = match(roster, { crafts: "nursing driving" }, { summonses });
    times.push(performance.now() - started);
  }
  const slowest = Math.max(...times);
  console.info(`2,000 members matched in at most ${slowest.toFixed(1)} ms`);
  expect(result.candidates.length + result.excluded.length).toBe(MEMBERS);
  expect(result.candidates.length).toBeGreaterThan(ENOUGH_CANDIDATES);
  expect(slowest).toBeLessThan(BUDGET_MS);
});
