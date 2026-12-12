// The audit half of SQLite Keep storage (ADR-028, decisions 8 and 13), apart for the
// file's size: first deliveries, totals per scope and the last backup.
import { integer, type SqlDriver, text } from "@gallants/store";
import { type KeepStorage, LAST_BACKUP_KEY } from "./keep-storage.ts";

export const DELIVERY_SCHEMA = `create table if not exists keep_deliveries (
   event text not null, persona text not null, at integer not null,
   primary key (event, persona)
 )`;

type Audit = Pick<
  KeepStorage,
  "noteDeliveries" | "deliveriesOf" | "scopeTotals" | "lastBackup"
>;

const marks = (count: number) =>
  Array.from({ length: count }, () => "?").join(", ");

export function sqliteAudit(db: SqlDriver): Audit {
  return {
    noteDeliveries: async (persona, events, at) => {
      db.transaction(() => {
        for (const event of events) {
          db.run(
            "insert into keep_deliveries (event, persona, at) values (?, ?, ?) on conflict do nothing",
            [event, persona, at],
          );
        }
      });
    },
    deliveriesOf: async (events) => {
      if (events.length === 0) return [];
      return db
        .all(
          `select event, persona, at from keep_deliveries where event in (${marks(events.length)}) order by event, at, persona`,
          events,
        )
        .map((row) => ({
          event: text(row, "event"),
          persona: text(row, "persona"),
          at: integer(row, "at"),
        }));
    },
    scopeTotals: async () =>
      db
        .all(
          "select scope, count(*) as events, sum(length(cast(body as blob))) as bytes from keep_events group by scope order by scope",
        )
        .map((row) => ({
          scope: text(row, "scope"),
          events: integer(row, "events"),
          bytes: integer(row, "bytes"),
        })),
    lastBackup: async () => {
      const [row] = db.all("select value from keep_meta where key = ?", [
        LAST_BACKUP_KEY,
      ]);
      return row === undefined ? null : backupTime(text(row, "value"));
    },
  };
}

/** The backup job writes UTC milliseconds; anything else is a broken host. */
export function backupTime(value: string): number {
  const at = Number(value);
  if (!Number.isSafeInteger(at) || at < 0) {
    throw new Error(`keep_meta ${LAST_BACKUP_KEY} holds ${value}, not a time`);
  }
  return at;
}
