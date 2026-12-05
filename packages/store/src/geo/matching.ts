import {
  AREA_PRECISION,
  type Band,
  bandBetween,
  cellsWithin,
  distanceKm,
  distanceToCellKm,
  encodeCell,
  type Point,
} from "@gallants/protocol";
import { integer, type SqlDriver, text } from "../sql.ts";

/** No member's travel radius is larger; bounds the cells a query must look at. */
export const MAX_TRAVEL_RADIUS_KM = 25;
/** Quest distances are shown to a tenth of a kilometre, never as coordinates. */
const DISTANCE_DECIMALS = 10;

/** What a Marshal sees for a candidate (REQ-087): a cell and a band, no position. */
export type Candidate = { member: string; cell: string; band: Band };

function placeholders(count: number): string {
  return Array.from({ length: count }, () => "?").join(", ");
}

/**
 * REQ-085's location part: members with the craft whose travel radius reaches the
 * Call, measured from the nearest edge of their cell, ranked by band. A member is never
 * missed (their true point is inside the cell); at worst one slightly too far is shown.
 */
export function matchCandidates(
  db: SqlDriver,
  call: { point: Point; craft: string },
): Candidate[] {
  const cells = cellsWithin(call.point, MAX_TRAVEL_RADIUS_KM, AREA_PRECISION);
  const callCell = encodeCell(call.point, AREA_PRECISION);
  const rows = db.all(
    `select m.id, m.cell, m.radius_km from members m
     join member_crafts c on c.member_id = m.id
     where c.craft = ? and m.cell in (${placeholders(cells.length)})`,
    [call.craft, ...cells],
  );
  return rows
    .filter((row) => {
      const radius = row.radius_km;
      if (typeof radius !== "number")
        throw new Error("member radius is not a number");
      return distanceToCellKm(call.point, text(row, "cell")) <= radius;
    })
    .map((row) => ({
      member: text(row, "id"),
      cell: text(row, "cell"),
      band: bandBetween(callCell, text(row, "cell")),
    }))
    .sort((a, b) => a.band - b.band || a.member.localeCompare(b.member));
}

export type QuestHit = { quest: string; distanceKm: number; startsAt: number };

/**
 * REQ-104 offline: cell IN query to narrow, exact distance to the Quest's public point
 * to filter and order, then date. Gives what a Keep's PostGIS query would give.
 */
export function searchQuests(
  db: SqlDriver,
  center: Point,
  radiusKm: number,
): QuestHit[] {
  const cells = cellsWithin(center, radiusKm, AREA_PRECISION);
  const rows = db.all(
    `select id, lat, lon, starts_at from quests where cell in (${placeholders(cells.length)})`,
    cells,
  );
  return rows
    .map((row) => {
      const { lat, lon } = row;
      if (typeof lat !== "number" || typeof lon !== "number") {
        throw new Error(`quest ${text(row, "id")} has no point`);
      }
      return {
        quest: text(row, "id"),
        exact: distanceKm(center, { lat, lon }),
        startsAt: integer(row, "starts_at"),
      };
    })
    .filter((hit) => hit.exact <= radiusKm)
    .sort((a, b) => a.exact - b.exact || a.startsAt - b.startsAt)
    .map((hit) => ({
      quest: hit.quest,
      distanceKm: Math.round(hit.exact * DISTANCE_DECIMALS) / DISTANCE_DECIMALS,
      startsAt: hit.startsAt,
    }));
}
