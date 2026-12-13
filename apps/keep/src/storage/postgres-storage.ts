import { randomUUID } from "node:crypto";
import { text } from "@gallants/store";
import postgres from "postgres";
import type {
  Citation,
  KeepStorage,
  Positioned,
  Signer,
  StoredEvent,
} from "./keep-storage.ts";
import { DELIVERY_SCHEMA, postgresAudit } from "./postgres-audit.ts";
import {
  AGREEMENT_SCHEMA,
  ERASURE_SCHEMA,
  postgresErasures,
} from "./postgres-erasures.ts";
import { PUSH_SCHEMA, postgresPush } from "./postgres-push.ts";
import { postgresRetired, RETIRED_SCHEMA } from "./postgres-retired.ts";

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
  "create table if not exists keep_meta (key text primary key, value text not null)",
  "create table if not exists keep_bundles (locator text primary key, body text not null)",
  "create table if not exists keep_media (name text primary key, data text not null, stored_at bigint not null)",
  `create table if not exists keep_citations (
     name text not null, event text not null, author text not null,
     scope text not null, primary key (name, event)
   )`,
  ERASURE_SCHEMA,
  AGREEMENT_SCHEMA,
  DELIVERY_SCHEMA,
  PUSH_SCHEMA,
  RETIRED_SCHEMA,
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
    ...postgresErasures(sql),
    ...postgresAudit(sql),
    ...postgresPush(sql),
    ...postgresRetired(sql),
    migrate: async () => {
      await sql.begin(async (tx) => {
        for (const statement of SCHEMA) await tx.unsafe(statement);
        await tx`insert into keep_meta (key, value) values ('lineage', ${randomUUID()})
          on conflict (key) do nothing`;
      });
    },
    lineage: async () => {
      const [row] =
        await sql`select value from keep_meta where key = 'lineage'`;
      if (row === undefined) throw new Error("the Keep has no lineage");
      return text(row, "value");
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
    bundle: async (locator) => {
      const [row] =
        await sql`select body from keep_bundles where locator = ${locator}`;
      return row === undefined ? null : text(row, "body");
    },
    putBundle: async (locator, body) => {
      await sql`insert into keep_bundles (locator, body) values (${locator}, ${body})
        on conflict (locator) do update set body = excluded.body`;
    },
    removeBundle: async (locator) => {
      await sql`delete from keep_bundles where locator = ${locator}`;
    },
    circlesOf: async (persona, grantType) =>
      (
        await sql`select distinct scope from keep_events
          where scope like 'circle:%'
            and (author = ${persona}
              or (type = ${grantType}
                and body::jsonb -> 'payload' ->> 'grantee' = ${persona}))
          order by scope`
      ).map((row) => text(row, "scope")),
    wrote: async (scope, author, type) =>
      (
        await sql`select 1 from keep_events
          where scope = ${scope} and author = ${author} and type = ${type} limit 1`
      ).length > 0,
    circlesWith: async (types) =>
      (
        await sql`select distinct scope from keep_events
          where scope like 'circle:%' and type in ${sql(types)}
          order by scope`
      ).map((row) => text(row, "scope")),
    circlesNaming: async (key, type, field) =>
      (
        await sql`select distinct scope from keep_events
          where scope like 'circle:%' and type = ${type}
            and body::jsonb -> 'payload' ->> ${field} = ${key}
          order by scope`
      ).map((row) => text(row, "scope")),
    names: async (scope, key, type, field) =>
      (
        await sql`select 1 from keep_events
          where scope = ${scope} and type = ${type}
            and body::jsonb -> 'payload' ->> ${field} = ${key} limit 1`
      ).length > 0,
    ...postgresMedia(sql),
    close: () => sql.end(),
  };
}

function postgresMedia(sql: postgres.Sql) {
  return {
    media: async (name: string) => {
      const [row] = await sql`select data from keep_media where name = ${name}`;
      return row === undefined ? null : text(row, "data");
    },
    putMedia: async (name: string, data: string, storedAt: number) => {
      await sql`insert into keep_media (name, data, stored_at)
        values (${name}, ${data}, ${storedAt}) on conflict (name) do nothing`;
    },
    cite: async ({ id, author, scope }: Signer, names: readonly string[]) => {
      for (const name of names) {
        await sql`insert into keep_citations (name, event, author, scope)
          values (${name}, ${id}, ${author}, ${scope}) on conflict do nothing`;
      }
    },
    uncite: async (event: string, { author, scope }: Signer) =>
      (
        await sql`delete from keep_citations where event = ${event}
          and author = ${author} and scope = ${scope} returning name`
      ).map((row) => text(row, "name")),
    citing: async (name: string): Promise<Citation[]> =>
      (
        await sql`select e.scope, e.body from keep_citations c
          join keep_events e on e.id = c.event
          where c.name = ${name} order by e.seq`
      ).map((row) => ({ scope: text(row, "scope"), body: text(row, "body") })),
    dropUncited: async (names: readonly string[] | null, before: number) => {
      const uncited = sql`name not in (select name from keep_citations)`;
      if (names === null) {
        await sql`delete from keep_media where stored_at < ${before} and ${uncited}`;
      } else if (names.length > 0) {
        await sql`delete from keep_media where name in ${sql(names)} and ${uncited}`;
      }
    },
  };
}
