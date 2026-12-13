// The SQLite Keep tables, apart from the storage for the file's size.
import { DELIVERY_SCHEMA } from "./sqlite-audit.ts";
import { AGREEMENT_SCHEMA, ERASURE_SCHEMA } from "./sqlite-erasures.ts";
import { PUSH_SCHEMA } from "./sqlite-push.ts";
import { RETIRED_SCHEMA } from "./sqlite-retired.ts";

export const SCHEMA: readonly string[] = [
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
  "create table if not exists keep_media (name text primary key, data text not null, stored_at integer not null)",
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
