import {
  AREA_PRECISION,
  cellBounds,
  distanceKm,
  encodeCell,
  type Point,
} from "@gallants/protocol";
import type { Candidate } from "../matching.ts";
import type { Seeded } from "./seed.ts";

export type CallStats = {
  falseNegatives: number;
  falsePositives: number;
  /** How far beyond their radius the furthest wrongly included member truly is. */
  worstExcessKm: number;
  discordantPairs: number;
  /** Discordant by more than one cell diagonal: what band tolerance does not cover. */
  discordantBeyondTolerance: number;
  /** The largest inversion, in cell diagonals; geometry bounds it at two. */
  worstInversionDiagonals: number;
  pairs: number;
  trueKmByBand: number[][];
};

/** The diagonal of the cell holding `point`: the band tolerance at this latitude. */
export function cellDiagonalKm(point: Point): number {
  const b = cellBounds(encodeCell(point, AREA_PRECISION));
  return distanceKm(
    { lat: b.minLat, lon: b.minLon },
    { lat: b.maxLat, lon: b.maxLon },
  );
}

/** Compares cell matching with what exact distances to the true points would give. */
export function compareCall(
  seeded: Seeded,
  call: { point: Point; craft: string },
  matched: readonly Candidate[],
): CallStats {
  const trueKm = (id: string): number => {
    const point = seeded.truePoints.get(id);
    if (point === undefined) throw new Error(`no true point for ${id}`);
    return distanceKm(call.point, point);
  };
  const exact = new Set(
    seeded.members
      .filter(
        (m) => m.crafts.includes(call.craft) && trueKm(m.id) <= m.radiusKm,
      )
      .map((m) => m.id),
  );
  const matchedIds = new Set(matched.map((c) => c.member));
  const radii = new Map(seeded.members.map((m) => [m.id, m.radiusKm]));
  const radius = (id: string): number => {
    const km = radii.get(id);
    if (km === undefined) throw new Error(`no radius for ${id}`);
    return km;
  };
  const wrong = [...matchedIds].filter((id) => !exact.has(id));
  const tolerance = cellDiagonalKm(call.point);
  const stats: CallStats = {
    falseNegatives: [...exact].filter((id) => !matchedIds.has(id)).length,
    falsePositives: wrong.length,
    worstExcessKm: Math.max(0, ...wrong.map((id) => trueKm(id) - radius(id))),
    discordantPairs: 0,
    discordantBeyondTolerance: 0,
    worstInversionDiagonals: 0,
    pairs: 0,
    trueKmByBand: [[], [], []],
  };
  for (const c of matched) stats.trueKmByBand[c.band]?.push(trueKm(c.member));
  countDiscordance(matched, trueKm, tolerance, stats);
  return stats;
}

function countDiscordance(
  matched: readonly Candidate[],
  trueKm: (id: string) => number,
  tolerance: number,
  stats: CallStats,
): void {
  for (const a of matched) {
    for (const b of matched) {
      if (a.band >= b.band) continue;
      stats.pairs += 1;
      const gap = trueKm(a.member) - trueKm(b.member);
      if (gap > 0) stats.discordantPairs += 1;
      if (gap > tolerance) stats.discordantBeyondTolerance += 1;
      stats.worstInversionDiagonals = Math.max(
        stats.worstInversionDiagonals,
        gap / tolerance,
      );
    }
  }
}

export function percentile(values: readonly number[], share: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return (
    sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))] ?? 0
  );
}
