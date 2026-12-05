import type { Point } from "@gallants/protocol";
import type { Seeded } from "@gallants/store/geo-testing";
import { quote } from "./postgis.ts";

const AREA_PRECISION = 5;
const METRES_PER_KM = 1000;

type Call = { id: number; point: Point; craft: string };

function values(rows: readonly string[]): string {
  return rows.join(",\n");
}

function geography(point: Point): string {
  return `st_setsrid(st_point(${point.lon}, ${point.lat}), 4326)::geography`;
}

/** Loads the seeded city into PostGIS tables, in one script. */
export function loadScript(
  seeded: Seeded,
  calls: readonly Call[],
  searches: readonly Call[],
  radiusKm: number,
): string {
  const members = seeded.members.map(
    (m) =>
      `(${quote(m.id)}, ${quote(m.cell)}, ${m.radiusKm}, array[${m.crafts.map(quote).join(",")}])`,
  );
  const quests = seeded.quests.map(
    (q) => `(${quote(q.id)}, ${geography(q)}, ${q.startsAt})`,
  );
  const callRows = calls.map(
    (c) => `(${c.id}, ${geography(c.point)}, ${quote(c.craft)})`,
  );
  const searchRows = searches.map((s) => `(${s.id}, ${geography(s.point)})`);
  return `
    set client_min_messages = warning;
    create extension if not exists postgis;
    drop table if exists members, quests, calls, searches;
    create table members (id text primary key, cell text, radius_km float8, crafts text[]);
    create table quests (id text primary key, geog geography, starts_at bigint);
    create table calls (id int primary key, geog geography, craft text);
    create table searches (id int primary key, geog geography);
    create table settings (radius_m float8);
    insert into members values ${values(members)};
    insert into quests values ${values(quests)};
    insert into calls values ${values(callRows)};
    insert into searches values ${values(searchRows)};
    insert into settings values (${radiusKm * METRES_PER_KM});
  `;
}

/**
 * PostGIS's own view of matching: reach from the geohash box on the ellipsoid, and the
 * band from cell equality or touching boxes (independent of neighbour arithmetic).
 */
export const MEMBER_QUERY = `
  select c.id, m.id,
    case
      when m.cell = st_geohash(c.geog::geometry, ${AREA_PRECISION}) then 0
      when st_touches(st_geomfromgeohash(m.cell),
                      st_geomfromgeohash(st_geohash(c.geog::geometry, ${AREA_PRECISION}))) then 1
      else 2
    end
  from calls c join members m on c.craft = any (m.crafts)
  where st_distance(st_geomfromgeohash(m.cell)::geography, c.geog) <= m.radius_km * ${METRES_PER_KM}
  order by c.id;
`;

export const QUEST_QUERY = `
  select s.id, q.id
  from searches s join quests q on st_dwithin(q.geog, s.geog, (select radius_m from settings))
  order by s.id, st_distance(q.geog, s.geog), q.starts_at;
`;
