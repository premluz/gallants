// The audit half of PostgreSQL Keep storage (ADR-028, decisions 8 and 13), apart for
// the file's size: first deliveries, totals per scope and the last backup.
import { text } from "@gallants/store";
import type postgres from "postgres";
import { type KeepStorage, LAST_BACKUP_KEY } from "./keep-storage.ts";
import { backupTime } from "./sqlite-audit.ts";

export const DELIVERY_SCHEMA = `create table if not exists keep_deliveries (
   event text not null, persona text not null, at bigint not null,
   primary key (event, persona)
 )`;

type Audit = Pick<
  KeepStorage,
  "noteDeliveries" | "deliveriesOf" | "scopeTotals" | "lastBackup"
>;

/** Counts and times come back from PostgreSQL as text, checked to be safe integers. */
function whole(row: postgres.Row, column: string): number {
  const value = Number(text(row, column));
  if (!Number.isSafeInteger(value)) {
    throw new Error(`${column} ${String(row[column])} is out of range`);
  }
  return value;
}

export function postgresAudit(sql: postgres.Sql): Audit {
  return {
    noteDeliveries: async (persona, events, at) => {
      if (events.length === 0) return;
      const rows = events.map((event) => ({ event, persona, at }));
      await sql`insert into keep_deliveries ${sql(rows, "event", "persona", "at")}
        on conflict do nothing`;
    },
    deliveriesOf: async (events) => {
      if (events.length === 0) return [];
      const rows = await sql`select event, persona, at::text as at
        from keep_deliveries where event in ${sql(events)}
        order by event, at, persona`;
      return rows.map((row) => ({
        event: text(row, "event"),
        persona: text(row, "persona"),
        at: whole(row, "at"),
      }));
    },
    scopeTotals: async () =>
      (
        await sql`select scope, count(*)::text as events,
          sum(octet_length(body))::text as bytes
          from keep_events group by scope order by scope`
      ).map((row) => ({
        scope: text(row, "scope"),
        events: whole(row, "events"),
        bytes: whole(row, "bytes"),
      })),
    lastBackup: async () => {
      const [row] =
        await sql`select value from keep_meta where key = ${LAST_BACKUP_KEY}`;
      return row === undefined ? null : backupTime(text(row, "value"));
    },
  };
}
