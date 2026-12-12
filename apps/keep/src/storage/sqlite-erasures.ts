// The erasure half of SQLite Keep storage (ADR-009), apart for the file's size: noted
// redactions, and what the Keep must still know once a payload is gone.
import type { Erasure } from "@gallants/protocol";
import { type Row, type SqlDriver, text } from "@gallants/store";
import type { KeepStorage, StoredEvent } from "./keep-storage.ts";

export const ERASURE_SCHEMA = `create table if not exists keep_erasures (
   target text not null, author text not null, scope text not null,
   primary key (target, author, scope)
 )`;

export const AGREEMENT_SCHEMA = `create table if not exists keep_agreements (
   event text primary key, fellowship text not null, chapter text not null
 )`;

const storedOf = (row: Row): StoredEvent => ({
  id: text(row, "id"),
  scope: text(row, "scope"),
  type: text(row, "type"),
  entity: text(row, "entity"),
  author: text(row, "author"),
  body: text(row, "body"),
});

type Erasures = Pick<
  KeepStorage,
  | "noteErasure"
  | "erasuresOf"
  | "stored"
  | "rewrite"
  | "noteAgreement"
  | "agreedChapters"
  | "assistingFellowships"
>;

export function sqliteErasures(db: SqlDriver): Erasures {
  return {
    noteErasure: async ({ target, author, scope }: Erasure) => {
      db.run(
        "insert into keep_erasures (target, author, scope) values (?, ?, ?) on conflict do nothing",
        [target, author, scope],
      );
    },
    erasuresOf: async (id) =>
      db
        .all(
          "select target, author, scope from keep_erasures where target = ?",
          [id],
        )
        .map((row) => ({
          target: text(row, "target"),
          author: text(row, "author"),
          scope: text(row, "scope"),
        })),
    stored: async (id) => {
      const [row] = db.all(
        "select id, scope, type, entity, author, body from keep_events where id = ?",
        [id],
      );
      return row === undefined ? null : storedOf(row);
    },
    rewrite: async (id, body) => {
      db.run("update keep_events set body = ? where id = ?", [body, id]);
    },
    noteAgreement: async (fellowship, event, chapter) => {
      db.run(
        "insert into keep_agreements (event, fellowship, chapter) values (?, ?, ?) on conflict do nothing",
        [event, fellowship, chapter],
      );
    },
    agreedChapters: async (fellowship) =>
      db
        .all(
          "select distinct chapter from keep_agreements where fellowship = ? order by chapter",
          [fellowship],
        )
        .map((row) => text(row, "chapter")),
    assistingFellowships: async (chapter) =>
      db
        .all(
          "select distinct fellowship from keep_agreements where chapter = ? order by fellowship",
          [chapter],
        )
        .map((row) => text(row, "fellowship")),
  };
}
