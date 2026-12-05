import { distanceKm } from "@gallants/protocol";
import { beforeAll, describe, expect, test } from "vitest";
import type { SqlDriver } from "../sql.ts";
import { openMemoryDriver } from "../wasm-driver.ts";
import { insertMembers, insertQuests, migrateGeo } from "./geo-tables.ts";
import { matchCandidates, searchQuests } from "./matching.ts";
import {
  type CallStats,
  compareCall,
  percentile,
} from "./testing/reference.ts";
import { scanForPositions } from "./testing/scan.ts";
import { CRAFTS, type Seeded, seedCity } from "./testing/seed.ts";

// EXP-006's sizes: a Chapter of 2,000 invented members and 500 Quests.
const MEMBERS = 2_000;
const QUESTS = 500;
const CALLS = 200;
const SEARCH_RADIUS_KM = 8;
const MATCH_BUDGET_MS = 1_000;
const P95 = 0.95;
/**
 * A neighbour-band member can be two diagonals away and a further-band member just
 * over one cell away, so bands can invert by up to two diagonals; never more.
 */
const MAX_INVERSION_DIAGONALS = 2;

let db: SqlDriver;
let seeded: Seeded;

beforeAll(async () => {
  db = await openMemoryDriver();
  migrateGeo(db);
  seeded = seedCity(6, { members: MEMBERS, quests: QUESTS });
  insertMembers(db, seeded.members);
  insertQuests(db, seeded.quests);
});

function calls() {
  return Array.from({ length: CALLS }, (_, i) => {
    const craft = CRAFTS[i % CRAFTS.length];
    if (craft === undefined) throw new Error("no craft");
    return { point: seeded.randomPoint(), craft };
  });
}

function summarize(all: readonly CallStats[], ms: readonly number[]) {
  const sum = (pick: (s: CallStats) => number) =>
    all.reduce((n, s) => n + pick(s), 0);
  return {
    falseNegatives: sum((s) => s.falseNegatives),
    falsePositives: sum((s) => s.falsePositives),
    worstExcessKm: Number(
      Math.max(...all.map((s) => s.worstExcessKm)).toFixed(2),
    ),
    pairs: sum((s) => s.pairs),
    discordantPairs: sum((s) => s.discordantPairs),
    discordantBeyondTolerance: sum((s) => s.discordantBeyondTolerance),
    worstInversionDiagonals: Number(
      Math.max(...all.map((s) => s.worstInversionDiagonals)).toFixed(2),
    ),
    bandsP95Km: [0, 1, 2].map((band) =>
      Number(
        percentile(
          all.flatMap((s) => s.trueKmByBand[band] ?? []),
          P95,
        ).toFixed(2),
      ),
    ),
    matchMsP95: Number(percentile(ms, P95).toFixed(1)),
    matchMsMax: Number(Math.max(...ms).toFixed(1)),
  };
}

describe("EXP-006: cell matching against true distances", () => {
  test("no member in reach is missed, and bands invert by at most two cells", () => {
    const stats: CallStats[] = [];
    const ms: number[] = [];
    let matched = 0;
    for (const call of calls()) {
      const start = performance.now();
      const candidates = matchCandidates(db, call);
      ms.push(performance.now() - start);
      matched += candidates.length;
      stats.push(compareCall(seeded, call, candidates));
    }
    const report = { calls: CALLS, matched, ...summarize(stats, ms) };
    console.log(`GEO_REPORT ${navigator.userAgent} ${JSON.stringify(report)}`);
    expect(report.falseNegatives).toBe(0);
    expect(report.worstInversionDiagonals).toBeLessThanOrEqual(
      MAX_INVERSION_DIAGONALS,
    );
    expect(report.matchMsMax).toBeLessThan(MATCH_BUDGET_MS);
  });

  test("offline Quest search gives exactly the brute-force order", () => {
    for (let i = 0; i < CALLS; i += 1) {
      const center = seeded.randomPoint();
      const local = searchQuests(db, center, SEARCH_RADIUS_KM).map(
        (hit) => hit.quest,
      );
      const brute = seeded.quests
        .map((quest) => ({ quest, km: distanceKm(center, quest) }))
        .filter((hit) => hit.km <= SEARCH_RADIUS_KM)
        .sort((a, b) => a.km - b.km || a.quest.startsAt - b.quest.startsAt)
        .map((hit) => hit.quest.id);
      expect(local).toEqual(brute);
    }
  });

  test("no matching response holds a member position finer than a cell", () => {
    const responses = calls().map((call) => matchCandidates(db, call));
    expect(responses.flat().length).toBeGreaterThan(0);
    expect(scanForPositions(responses)).toEqual([]);
  });
});
