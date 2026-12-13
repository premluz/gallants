import { randomUUID } from "node:crypto";
import { integer, type SqlDriver, text } from "@gallants/store";
import type {
  Citation,
  KeepStorage,
  Positioned,
  Signer,
  StoredEvent,
} from "./keep-storage.ts";
import { sqliteAudit } from "./sqlite-audit.ts";
import { sqliteErasures } from "./sqlite-erasures.ts";
import { sqlitePush } from "./sqlite-push.ts";
import { sqliteRetired } from "./sqlite-retired.ts";
import { SCHEMA } from "./sqlite-schema.ts";

/** Keep storage on any SQLite driver: Node.js's for tests, WebAssembly in sync tests. */
export function sqliteStorage(db: SqlDriver): KeepStorage {
  return {
    ...sqliteErasures(db),
    ...sqliteAudit(db),
    ...sqlitePush(db),
    ...sqliteRetired(db),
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
    circlesWith: async (types) => {
      const marks = types.map(() => "?").join(", ");
      return db
        .all(
          `select distinct scope from keep_events
           where scope like 'circle:%' and type in (${marks}) order by scope`,
          [...types],
        )
        .map((row) => text(row, "scope"));
    },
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
    ...sqliteMedia(db),
    close: async () => db.close(),
  };
}

const UNCITED = "name not in (select name from keep_citations)";

function sqliteMedia(db: SqlDriver) {
  return {
    media: async (name: string) => {
      const [row] = db.all("select data from keep_media where name = ?", [
        name,
      ]);
      return row === undefined ? null : text(row, "data");
    },
    putMedia: async (name: string, data: string, storedAt: number) => {
      db.run(
        "insert into keep_media (name, data, stored_at) values (?, ?, ?) on conflict (name) do nothing",
        [name, data, storedAt],
      );
    },
    cite: async ({ id, author, scope }: Signer, names: readonly string[]) => {
      for (const name of names) {
        db.run(
          "insert into keep_citations (name, event, author, scope) values (?, ?, ?, ?) on conflict do nothing",
          [name, id, author, scope],
        );
      }
    },
    uncite: async (event: string, { author, scope }: Signer) =>
      db.transaction(() => {
        const mine = "where event = ? and author = ? and scope = ?";
        const at = [event, author, scope];
        const names = db
          .all(`select name from keep_citations ${mine}`, at)
          .map((row) => text(row, "name"));
        db.run(`delete from keep_citations ${mine}`, at);
        return names;
      }),
    citing: async (name: string): Promise<Citation[]> =>
      db
        .all(
          `select e.scope, e.body from keep_citations c
           join keep_events e on e.id = c.event where c.name = ? order by e.seq`,
          [name],
        )
        .map((row) => ({ scope: text(row, "scope"), body: text(row, "body") })),
    dropUncited: async (names: readonly string[] | null, before: number) => {
      if (names === null) {
        db.run(`delete from keep_media where stored_at < ? and ${UNCITED}`, [
          before,
        ]);
        return;
      }
      for (const name of names) {
        db.run(`delete from keep_media where name = ? and ${UNCITED}`, [name]);
      }
    },
  };
}
