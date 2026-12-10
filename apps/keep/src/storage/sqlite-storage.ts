import { randomUUID } from "node:crypto";
import { integer, type SqlDriver, text } from "@gallants/store";
import type { KeepStorage, Positioned, StoredEvent } from "./keep-storage.ts";

const SCHEMA: readonly string[] = [
  `create table if not exists keep_events (
     seq integer primary key autoincrement,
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
];

/** Keep storage on any SQLite driver: Node.js's for tests, WebAssembly in sync tests. */
export function sqliteStorage(db: SqlDriver): KeepStorage {
  return {
    migrate: async () => {
      db.transaction(() => {
        for (const statement of SCHEMA) db.run(statement);
        db.run(
          "insert into keep_meta (key, value) values ('lineage', ?) on conflict (key) do nothing",
          [randomUUID()],
        );
      });
    },
    lineage: async () => {
      const [row] = db.all("select value from keep_meta where key = 'lineage'");
      if (row === undefined) throw new Error("the Keep has no lineage");
      return text(row, "value");
    },
    has: async (id) =>
      db.all("select 1 from keep_events where id = ?", [id]).length > 0,
    relevant: async (scope, entity, types) => {
      const marks = types.map(() => "?").join(", ");
      return db
        .all(
          `select body from keep_events
           where scope = ? and (entity = ? or type in (${marks})) order by seq`,
          [scope, entity, ...types],
        )
        .map((row) => text(row, "body"));
    },
    insert: async (event: StoredEvent) =>
      db.transaction(() => {
        db.run(
          "insert into keep_events (id, scope, type, entity, author, body) values (?, ?, ?, ?, ?, ?)",
          [
            event.id,
            event.scope,
            event.type,
            event.entity,
            event.author,
            event.body,
          ],
        );
        const [row] = db.all("select seq from keep_events where id = ?", [
          event.id,
        ]);
        if (row === undefined)
          throw new Error(`event ${event.id} vanished on insert`);
        return integer(row, "seq");
      }),
    page: async (scope, after, limit): Promise<Positioned[]> =>
      db
        .all(
          "select seq, body from keep_events where scope = ? and seq > ? order by seq limit ?",
          [scope, after, limit],
        )
        .map((row) => ({ seq: integer(row, "seq"), body: text(row, "body") })),
    bundle: async (locator) => {
      const [row] = db.all("select body from keep_bundles where locator = ?", [
        locator,
      ]);
      return row === undefined ? null : text(row, "body");
    },
    putBundle: async (locator, body) => {
      db.run(
        "insert into keep_bundles (locator, body) values (?, ?) on conflict (locator) do update set body = excluded.body",
        [locator, body],
      );
    },
    removeBundle: async (locator) => {
      db.run("delete from keep_bundles where locator = ?", [locator]);
    },
    circlesOf: async (persona, grantType) =>
      db
        .all(
          `select distinct scope from keep_events
           where scope like 'circle:%'
             and (author = ? or (type = ? and json_extract(body, '$.payload.grantee') = ?))
           order by scope`,
          [persona, grantType, persona],
        )
        .map((row) => text(row, "scope")),
    wrote: async (scope, author, type) =>
      db.all(
        "select 1 from keep_events where scope = ? and author = ? and type = ? limit 1",
        [scope, author, type],
      ).length > 0,
    circlesNaming: async (key, type, field) =>
      db
        .all(
          `select distinct scope from keep_events
           where scope like 'circle:%' and type = ?
             and json_extract(body, '$.payload.' || ?) = ?
           order by scope`,
          [type, field, key],
        )
        .map((row) => text(row, "scope")),
    names: async (scope, key, type, field) =>
      db.all(
        `select 1 from keep_events
         where scope = ? and type = ? and json_extract(body, '$.payload.' || ?) = ?
         limit 1`,
        [scope, type, field, key],
      ).length > 0,
    close: async () => db.close(),
  };
}
