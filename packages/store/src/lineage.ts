import { integer, type SqlDriver, text } from "./sql.ts";

function outboxSize(db: SqlDriver): number {
  const [row] = db.all("select count(*) as n from outbox");
  if (row === undefined) throw new Error("count returned no row");
  return integer(row, "n");
}

/**
 * Compares the lineage a Keep reports with the one this device last saw from it. A
 * change means the Keep was restored (or replaced): every accepted event of `scopes`
 * goes back into the outbox, since the Keep de-duplicates, and the Keep's cursors are
 * dropped, so the device re-pushes what the Keep may lack and pulls from the start
 * (REQ-058; mechanism is the Q-015 default). `requeued` counts events queued again.
 */
export function followLineage(
  db: SqlDriver,
  keep: string,
  lineage: string,
  scopes: readonly string[],
): { changed: boolean; requeued: number } {
  const key = `lineage:${keep}`;
  return db.transaction(() => {
    const [row] = db.all("select value from meta where key = ?", [key]);
    db.run(
      `insert into meta (key, value) values (?, ?)
       on conflict (key) do update set value = excluded.value`,
      [key, lineage],
    );
    if (row === undefined || text(row, "value") === lineage) {
      return { changed: false, requeued: 0 };
    }
    const before = outboxSize(db);
    const marks = scopes.map(() => "?").join(", ");
    db.run(
      `insert into outbox (event_id)
       select id from events where status = 'accepted' and scope in (${marks})
       order by lamport
       on conflict (event_id) do nothing`,
      [...scopes],
    );
    db.run("delete from cursors where keep = ?", [keep]);
    return { changed: true, requeued: outboxSize(db) - before };
  });
}
