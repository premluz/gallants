// The entities a SQLite Keep retired (ADR-036, decision 1): ids only, kept so an event
// that arrives later for one of them is filed without its payload.
import { type SqlDriver, text } from "@gallants/store";
import type { KeepStorage } from "./keep-storage.ts";

export const RETIRED_SCHEMA = `create table if not exists keep_retired (
   scope text not null, entity text not null, at integer not null,
   primary key (scope, entity)
 )`;

type Retired = Pick<KeepStorage, "retire" | "retired">;

export function sqliteRetired(db: SqlDriver): Retired {
  return {
    retire: async (scope, entities, at) => {
      db.transaction(() => {
        for (const entity of entities) {
          db.run(
            "insert into keep_retired (scope, entity, at) values (?, ?, ?) on conflict do nothing",
            [scope, entity, at],
          );
        }
      });
    },
    retired: async (scope) =>
      db
        .all(
          "select entity from keep_retired where scope = ? order by entity",
          [scope],
        )
        .map((row) => text(row, "entity")),
  };
}
