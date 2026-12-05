import { distanceKm, distanceToCellKm, type Point } from "@gallants/protocol";
import {
  insertMembers,
  insertQuests,
  matchCandidates,
  migrateGeo,
  searchQuests,
} from "@gallants/store/geo";
import { CRAFTS, type Seeded, seedCity } from "@gallants/store/geo-testing";
import { openMemoryDriver } from "@gallants/store/wasm";
import { PostgisContainer } from "./postgis.ts";
import { loadScript, MEMBER_QUERY, QUEST_QUERY } from "./postgis-sql.ts";

// The same sizes as the local experiment (FACT-026), on the same seeded city.
const SEED = 6;
const MEMBERS = 2_000;
const QUESTS = 500;
const CALLS = 200;
const SEARCH_RADIUS_KM = 8;
/** PostGIS measures on the WGS84 ellipsoid, the local code on a sphere. */
const TOLERANCE_KM = 0.1;

type Call = { id: number; point: Point; craft: string };
type Diff = { kind: string; at: number; item: string; marginKm: number };

function workload(seeded: Seeded): { calls: Call[]; searches: Call[] } {
  const make = (id: number): Call => {
    const craft = CRAFTS[id % CRAFTS.length];
    if (craft === undefined) throw new Error("no craft");
    return { id, point: seeded.randomPoint(), craft };
  };
  return {
    calls: Array.from({ length: CALLS }, (_, i) => make(i)),
    searches: Array.from({ length: CALLS }, (_, i) => make(i)),
  };
}

function grouped(rows: string[][]): Map<number, string[]> {
  const byId = new Map<number, string[]>();
  for (const [id, item, band] of rows) {
    if (id === undefined || item === undefined)
      throw new Error("short PostGIS row");
    const list = byId.get(Number(id)) ?? [];
    list.push(band === undefined ? item : `${band}:${item}`);
    byId.set(Number(id), list);
  }
  return byId;
}

function setDiffs(
  local: string[],
  remote: string[],
  at: number,
  margin: (item: string) => number,
): Diff[] {
  const l = new Set(local);
  const r = new Set(remote);
  return [
    ...local.filter((x) => !r.has(x)),
    ...remote.filter((x) => !l.has(x)),
  ].map((item) => ({
    kind: l.has(item) ? "only-local" : "only-postgis",
    at,
    item,
    marginKm: margin(item),
  }));
}

type Local = Awaited<ReturnType<typeof openMemoryDriver>>;

function compareMembers(
  db: Local,
  seeded: Seeded,
  calls: readonly Call[],
  remote: Map<number, string[]>,
): Diff[] {
  const members = new Map(seeded.members.map((m) => [m.id, m]));
  return calls.flatMap((call) => {
    const local = matchCandidates(db, call)
      .map((c) => `${c.band}:${c.member}`)
      .sort();
    // No rows for a Call means PostGIS matched no one.
    return setDiffs(
      local,
      (remote.get(call.id) ?? []).sort(),
      call.id,
      (item) => {
        const member = members.get(item.split(":")[1] ?? "");
        if (member === undefined) throw new Error(`unknown member ${item}`);
        return Math.abs(
          distanceToCellKm(call.point, member.cell) - member.radiusKm,
        );
      },
    );
  });
}

/** Set differences, plus how far apart (locally) two Quests are where the order swaps. */
function compareQuests(
  db: Local,
  seeded: Seeded,
  searches: readonly Call[],
  remote: Map<number, string[]>,
) {
  const quests = new Map(seeded.quests.map((q) => [q.id, q]));
  const diffs: Diff[] = [];
  let reordered = 0;
  let worstSwapKm = 0;
  for (const search of searches) {
    const km = (item: string): number => {
      const quest = quests.get(item);
      if (quest === undefined) throw new Error(`unknown quest ${item}`);
      return distanceKm(search.point, quest);
    };
    const local = searchQuests(db, search.point, SEARCH_RADIUS_KM).map(
      (h) => h.quest,
    );
    const theirs = remote.get(search.id) ?? [];
    const found = setDiffs(local, theirs, search.id, (item) =>
      Math.abs(km(item) - SEARCH_RADIUS_KM),
    );
    diffs.push(...found);
    if (found.length > 0 || local.join() === theirs.join()) continue;
    reordered += 1;
    local.forEach((item, i) => {
      const other = theirs[i];
      if (other !== undefined)
        worstSwapKm = Math.max(worstSwapKm, Math.abs(km(item) - km(other)));
    });
  }
  return { diffs, reordered, worstSwapKm };
}

async function main(): Promise<void> {
  const seeded = seedCity(SEED, { members: MEMBERS, quests: QUESTS });
  const { calls, searches } = workload(seeded);
  const db = await openMemoryDriver();
  migrateGeo(db);
  insertMembers(db, seeded.members);
  insertQuests(db, seeded.quests);
  const postgis = PostgisContainer.start("gallants-exp006");
  try {
    postgis.sql(loadScript(seeded, calls, searches, SEARCH_RADIUS_KM));
    const memberDiffs = compareMembers(
      db,
      seeded,
      calls,
      grouped(postgis.sql(MEMBER_QUERY)),
    );
    const quest = compareQuests(
      db,
      seeded,
      searches,
      grouped(postgis.sql(QUEST_QUERY)),
    );
    const diffs = [...memberDiffs, ...quest.diffs];
    const worst = Math.max(
      0,
      ...diffs.map((d) => d.marginKm),
      quest.worstSwapKm,
    );
    const report = {
      calls: CALLS,
      searches: CALLS,
      memberDiffs: memberDiffs.length,
      questDiffs: quest.diffs.length,
      reorderedSearches: quest.reordered,
      worstBoundaryMarginKm: Number(
        Math.max(0, ...diffs.map((d) => d.marginKm)).toFixed(4),
      ),
      worstSwapKm: Number(quest.worstSwapKm.toFixed(4)),
      toleranceKm: TOLERANCE_KM,
      postgis: postgis.sql("select postgis_lib_version()")[0]?.[0],
    };
    console.log(`POSTGIS_COMPARE ${JSON.stringify(report)}`);
    if (worst > TOLERANCE_KM)
      throw new Error(`a disagreement is ${worst} km wide`);
  } finally {
    postgis.stop();
  }
}

await main();
