import { AUDIT_TABLES } from "./audit.ts";
import { ERASURES_TABLE } from "./erasure.ts";
import { NOTICE_TABLES } from "./notices.ts";
import { RETIRED_TABLE } from "./retention.ts";
import type { SqlDriver } from "./sql.ts";

export const SCHEMA_VERSION = 1;

/**
 * Events keep their full signed body; the other event columns are copies for querying.
 * Read models are not stored: they rebuild from the log (see read-models.ts).
 */
const STATEMENTS: readonly string[] = [
  `create table if not exists events (
     id text primary key,
     scope text not null,
     type text not null,
     entity text not null,
     author text not null,
     lamport integer not null,
     created_at integer not null,
     body text not null,
     origin text not null check (origin in ('local', 'remote')),
     status text not null check (status in ('pending', 'accepted', 'rejected')),
     reason text
   )`,
  "create index if not exists events_scope_type on events (scope, type)",
  "create index if not exists events_entity on events (entity)",
  "create index if not exists events_status on events (status)",
  `create table if not exists outbox (
     seq integer primary key autoincrement,
     event_id text not null unique references events (id),
     attempts integer not null default 0,
     next_at integer not null default 0
   )`,
  `create table if not exists cursors (
     keep text not null,
     scope text not null,
     cursor text not null,
     synced_at integer not null,
     primary key (keep, scope)
   )`,
  "create table if not exists meta (key text primary key, value text not null)",
  // Chronicle images (ADR-025, decision 9): this device's own wait to be uploaded
  // before the events citing them are pushed; others' are kept once fetched.
  `create table if not exists media (
     name text primary key,
     data text not null,
     status text not null check (status in ('pending', 'sent'))
   )`,
  ERASURES_TABLE,
  RETIRED_TABLE,
  ...AUDIT_TABLES,
  ...NOTICE_TABLES,
];

export function migrate(db: SqlDriver): void {
  db.transaction(() => {
    for (const statement of STATEMENTS) db.run(statement);
    db.run(
      "insert into meta (key, value) values ('schema_version', ?) on conflict (key) do nothing",
      [String(SCHEMA_VERSION)],
    );
  });
}
