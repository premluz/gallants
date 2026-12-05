import { integer, optionalText, type SqlDriver, text } from "./sql.ts";

export type Rejection = {
  id: string;
  type: string;
  entity: string;
  reason: string;
};

/** What REQ-053 asks every screen to show, and the "not accepted" list of REQ-049. */
export type SyncStatus = {
  waiting: number;
  rejected: Rejection[];
  scopes: { keep: string; scope: string; syncedAt: number }[];
};

export function syncStatus(db: SqlDriver): SyncStatus {
  const [count] = db.all("select count(*) as n from outbox");
  const rejected = db
    .all(
      "select id, type, entity, reason from events where status = 'rejected' order by lamport",
    )
    .map((row) => ({
      id: text(row, "id"),
      type: text(row, "type"),
      entity: text(row, "entity"),
      reason: optionalText(row, "reason") ?? "no reason given",
    }));
  const scopes = db
    .all("select keep, scope, synced_at from cursors order by scope")
    .map((row) => ({
      keep: text(row, "keep"),
      scope: text(row, "scope"),
      syncedAt: integer(row, "synced_at"),
    }));
  return {
    waiting: count === undefined ? 0 : integer(count, "n"),
    rejected,
    scopes,
  };
}

/** Whether an event is still waiting for the Keep: the "not yet synced" mark of REQ-046. */
export function isPending(db: SqlDriver, id: string): boolean {
  return db.all("select 1 from outbox where event_id = ?", [id]).length > 0;
}
