// The entities a PostgreSQL Keep retired (ADR-036, decision 1): ids only, kept so an
// event that arrives later for one of them is filed without its payload.
import { text } from "@gallants/store";
import type postgres from "postgres";
import type { KeepStorage } from "./keep-storage.ts";

export const RETIRED_SCHEMA = `create table if not exists keep_retired (
   scope text not null, entity text not null, at bigint not null,
   primary key (scope, entity)
 )`;

type Retired = Pick<KeepStorage, "retire" | "retired">;

export function postgresRetired(sql: postgres.Sql): Retired {
  return {
    retire: async (scope, entities, at) => {
      for (const entity of entities) {
        await sql`insert into keep_retired (scope, entity, at)
          values (${scope}, ${entity}, ${at}) on conflict do nothing`;
      }
    },
    retired: async (scope) =>
      (
        await sql`select entity from keep_retired where scope = ${scope}
          order by entity`
      ).map((row) => text(row, "entity")),
  };
}
