import { text } from "@gallants/store";
import postgres from "postgres";
import type { KeepStorage, Positioned, StoredEvent } from "./keep-storage.ts";

const SCHEMA: readonly string[] = [
  `create table if not exists keep_events (
     seq bigint generated always as identity primary key,
     id text not null unique,
     scope text not null,
     type text not null,
     entity text not null,
     author text not null,
     body text not null
   )`,
  "create index if not exists keep_events_scope on keep_events (scope, seq)",
  "create index if not exists keep_events_entity on keep_events (scope, entity)",
  "create index if not exists keep_events_type on keep_events (scope, type)",
  "create index if not exists keep_events_author on keep_events (author)",
];

/**
 * Positions are bigint in PostgreSQL. They are read as text and checked to be safe
 * integers, so a Keep past 2^53 events fails loudly instead of skipping positions.
 */
function position(row: postgres.Row): number {
  const value = Number(text(row, "seq"));
  if (!Number.isSafeInteger(value))
    throw new Error(`position ${row.seq} is out of range`);
  return value;
}

/** Keep storage on PostgreSQL (ADR-007), from a connection URL. */
export function postgresStorage(url: string): KeepStorage {
  const sql = postgres(url, { onnotice: false });
  return {
    migrate: async () => {
      await sql.begin(async (tx) => {
        for (const statement of SCHEMA) await tx.unsafe(statement);
      });
    },
    has: async (id) =>
      (await sql`select 1 from keep_events where id = ${id}`).length > 0,
    relevant: async (scope, entity, types) =>
      (
        await sql`select body from keep_events
          where scope = ${scope} and (entity = ${entity} or type in ${sql(types)})
          order by seq`
      ).map((row) => text(row, "body")),
    insert: async (event: StoredEvent) => {
      const [row] = await sql`insert into keep_events
        (id, scope, type, entity, author, body)
        values (${event.id}, ${event.scope}, ${event.type}, ${event.entity},
                ${event.author}, ${event.body})
        returning seq::text as seq`;
      if (row === undefined)
        throw new Error(`event ${event.id} was not inserted`);
      return position(row);
    },
    page: async (scope, after, limit): Promise<Positioned[]> =>
      // Order by the column, not the text alias: "10" sorts before "9".
      (
        await sql`select seq::text as seq, body from keep_events
          where scope = ${scope} and seq > ${after}
          order by keep_events.seq limit ${limit}`
      ).map((row) => ({ seq: position(row), body: text(row, "body") })),
    circlesOf: async (persona, grantType) =>
      (
        await sql`select distinct scope from keep_events
          where scope like 'circle:%'
            and (author = ${persona}
              or (type = ${grantType}
                and body::jsonb -> 'payload' ->> 'grantee' = ${persona}))
          order by scope`
      ).map((row) => text(row, "scope")),
    close: () => sql.end(),
  };
}
