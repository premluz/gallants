import type { SqlDriver } from "../sql.ts";

/**
 * EXP-006's local tables. Members carry only a cell (ADR-013); Quests carry a point,
 * because their place is public. In r1 these become read models built from events.
 */
const STATEMENTS: readonly string[] = [
  `create table if not exists members (
     id text primary key,
     cell text not null,
     radius_km real not null
   )`,
  "create index if not exists members_cell on members (cell)",
  `create table if not exists member_crafts (
     member_id text not null references members (id),
     craft text not null,
     primary key (member_id, craft)
   )`,
  "create index if not exists member_crafts_craft on member_crafts (craft, member_id)",
  `create table if not exists quests (
     id text primary key,
     cell text not null,
     lat real not null,
     lon real not null,
     starts_at integer not null
   )`,
  "create index if not exists quests_cell on quests (cell)",
];

export function migrateGeo(db: SqlDriver): void {
  db.transaction(() => {
    for (const statement of STATEMENTS) db.run(statement);
  });
}

export type MemberRow = {
  id: string;
  cell: string;
  radiusKm: number;
  crafts: string[];
};
export type QuestRow = {
  id: string;
  lat: number;
  lon: number;
  cell: string;
  startsAt: number;
};

export function insertMembers(
  db: SqlDriver,
  members: readonly MemberRow[],
): void {
  db.transaction(() => {
    for (const member of members) {
      db.run("insert into members (id, cell, radius_km) values (?, ?, ?)", [
        member.id,
        member.cell,
        member.radiusKm,
      ]);
      for (const craft of member.crafts) {
        db.run("insert into member_crafts (member_id, craft) values (?, ?)", [
          member.id,
          craft,
        ]);
      }
    }
  });
}

export function insertQuests(db: SqlDriver, quests: readonly QuestRow[]): void {
  db.transaction(() => {
    for (const quest of quests) {
      db.run(
        "insert into quests (id, cell, lat, lon, starts_at) values (?, ?, ?, ?, ?)",
        [quest.id, quest.cell, quest.lat, quest.lon, quest.startsAt],
      );
    }
  });
}
