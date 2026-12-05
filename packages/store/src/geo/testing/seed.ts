import { AREA_PRECISION, encodeCell, type Point } from "@gallants/protocol";
import { seededRandom } from "@gallants/protocol/testing";
import type { MemberRow, QuestRow } from "../geo-tables.ts";

/**
 * Approximate extent of Warsaw, chosen because the pilot city is not named yet (Q-009)
 * and its latitude, about 52° N, is what shapes geohash cells. No real places or
 * people: every point is random.
 */
export const CITY = {
  minLat: 52.1,
  maxLat: 52.37,
  minLon: 20.85,
  maxLon: 21.27,
} as const;

export const CRAFTS = [
  "shopping",
  "transport",
  "repairs",
  "company",
  "paperwork",
] as const;
const RADII_KM = [3, 5, 10, 20] as const;
/** Each craft is held by about this share of members. */
const CRAFT_SHARE = 0.4;
const CLUSTERS = 5;
const CLUSTER_SHARE = 0.3;
const CLUSTER_SPREAD_DEG = 0.02;
const DAY_MS = 86_400_000;
const QUEST_DAYS = 60;

export type Seeded = {
  members: MemberRow[];
  quests: QuestRow[];
  /** Only for the reference: true positions, never written to the store. */
  truePoints: Map<string, Point>;
  randomPoint: () => Point;
};

function pick<T>(items: readonly T[], random: () => number): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error("cannot pick from an empty list");
  return item;
}

export function seedCity(
  seed: number,
  counts: { members: number; quests: number },
): Seeded {
  const random = seededRandom(seed);
  const uniform = (): Point => ({
    lat: CITY.minLat + random() * (CITY.maxLat - CITY.minLat),
    lon: CITY.minLon + random() * (CITY.maxLon - CITY.minLon),
  });
  const centers = Array.from({ length: CLUSTERS }, uniform);
  const memberPoint = (): Point => {
    if (random() >= CLUSTER_SHARE) return uniform();
    const center = pick(centers, random);
    const spread = () => (random() - random()) * CLUSTER_SPREAD_DEG;
    return { lat: center.lat + spread(), lon: center.lon + spread() };
  };
  const truePoints = new Map<string, Point>();
  const members = Array.from({ length: counts.members }, (_, i): MemberRow => {
    const id = `member-${i}`;
    const point = memberPoint();
    truePoints.set(id, point);
    const crafts = CRAFTS.filter(() => random() < CRAFT_SHARE);
    return {
      id,
      // What the device sends (ADR-013): the cell only.
      cell: encodeCell(point, AREA_PRECISION),
      radiusKm: pick(RADII_KM, random),
      crafts: crafts.length > 0 ? crafts : [pick(CRAFTS, random)],
    };
  });
  const quests = Array.from({ length: counts.quests }, (_, i): QuestRow => {
    const point = uniform();
    return {
      id: `quest-${i}`,
      ...point,
      cell: encodeCell(point, AREA_PRECISION),
      startsAt: Math.floor(random() * QUEST_DAYS) * DAY_MS,
    };
  });
  return { members, quests, truePoints, randomPoint: uniform };
}
