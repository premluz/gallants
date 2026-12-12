// The erasure half of PostgreSQL Keep storage (ADR-009), apart for the file's size:
// noted redactions, and what the Keep must still know once a payload is gone.
import type { Erasure } from "@gallants/protocol";
import { text } from "@gallants/store";
import type postgres from "postgres";
import type { KeepStorage } from "./keep-storage.ts";

export const ERASURE_SCHEMA = `create table if not exists keep_erasures (
   target text not null, author text not null, scope text not null,
   primary key (target, author, scope)
 )`;

export const AGREEMENT_SCHEMA = `create table if not exists keep_agreements (
   event text primary key, fellowship text not null, chapter text not null
 )`;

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

export function postgresErasures(sql: postgres.Sql): Erasures {
  return {
    noteErasure: async ({ target, author, scope }: Erasure) => {
      await sql`insert into keep_erasures (target, author, scope)
        values (${target}, ${author}, ${scope}) on conflict do nothing`;
    },
    erasuresOf: async (id) =>
      (
        await sql`select target, author, scope from keep_erasures where target = ${id}`
      ).map((row) => ({
        target: text(row, "target"),
        author: text(row, "author"),
        scope: text(row, "scope"),
      })),
    stored: async (id) => {
      const [row] = await sql`select id, scope, type, entity, author, body
        from keep_events where id = ${id}`;
      if (row === undefined) return null;
      return {
        id: text(row, "id"),
        scope: text(row, "scope"),
        type: text(row, "type"),
        entity: text(row, "entity"),
        author: text(row, "author"),
        body: text(row, "body"),
      };
    },
    rewrite: async (id, body) => {
      await sql`update keep_events set body = ${body} where id = ${id}`;
    },
    noteAgreement: async (fellowship, event, chapter) => {
      await sql`insert into keep_agreements (event, fellowship, chapter)
        values (${event}, ${fellowship}, ${chapter}) on conflict do nothing`;
    },
    agreedChapters: async (fellowship) =>
      (
        await sql`select distinct chapter from keep_agreements
          where fellowship = ${fellowship} order by chapter`
      ).map((row) => text(row, "chapter")),
    assistingFellowships: async (chapter) =>
      (
        await sql`select distinct fellowship from keep_agreements
          where chapter = ${chapter} order by fellowship`
      ).map((row) => text(row, "fellowship")),
  };
}
