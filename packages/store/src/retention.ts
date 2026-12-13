// The device applies the retention rule as the Keep does (ADR-034, decision 9;
// ADR-036): by its own clock, when it starts and when it syncs. The payloads of what
// has fallen due are deleted from the store, and the retired entities are listed so a
// late event for one of them is filed without its payload.
import {
  dueEntities,
  foundingKeyOf,
  outlivesRetirement,
  type SignedEvent,
  withoutPayload,
} from "@gallants/protocol";
import type { ReadModels } from "./read-models.ts";
import { type SqlDriver, text } from "./sql.ts";

export const RETIRED_TABLE = `create table if not exists retired (
   scope text not null, entity text not null, at integer not null,
   primary key (scope, entity)
 )`;

function isRetired(db: SqlDriver, scope: string, entity: string): boolean {
  const rows = db.all(
    "select 1 as found from retired where scope = ? and entity = ?",
    [scope, entity],
  );
  return rows.length > 0;
}

/** The form to file a pulled event in: without its payload if its entity is retired. */
export function asRetained(db: SqlDriver, event: SignedEvent): SignedEvent {
  const { scope, entity, type } = event.header;
  if (event.payload === null || outlivesRetirement(type)) return event;
  return isRetired(db, scope, entity) ? withoutPayload(event) : event;
}

function circles(db: SqlDriver): string[] {
  return db
    .all("select distinct scope from events order by scope")
    .map((row) => text(row, "scope"))
    .filter((scope) => foundingKeyOf(scope) !== null);
}

/** What the device has not sent yet is left whole: the Keep files it empty itself. */
function pendingIds(db: SqlDriver, scope: string): Set<string> {
  const rows = db.all(
    "select id from events where scope = ? and status = 'pending'",
    [scope],
  );
  return new Set(rows.map((row) => text(row, "id")));
}

function retireScope(
  db: SqlDriver,
  models: ReadModels,
  scope: string,
  now: number,
): number {
  const events = models.events(scope);
  for (const entity of dueEntities(events, models.get(scope), now)) {
    db.run(
      "insert into retired (scope, entity, at) values (?, ?, ?) on conflict do nothing",
      [scope, entity, now],
    );
  }
  const pending = pendingIds(db, scope);
  let erased = 0;
  for (const event of events) {
    if (pending.has(event.id) || asRetained(db, event) === event) continue;
    db.run("update events set body = ? where id = ?", [
      JSON.stringify(withoutPayload(event)),
      event.id,
    ]);
    erased += 1;
  }
  return erased;
}

/** Applies the rule to every Circle held; returns how many payloads were deleted. */
export function retireDue(
  db: SqlDriver,
  models: ReadModels,
  now: number,
): number {
  let erased = 0;
  for (const scope of circles(db)) {
    let inScope = 0;
    db.transaction(() => {
      inScope = retireScope(db, models, scope, now);
    });
    if (inScope > 0) models.invalidate([scope]);
    erased += inScope;
  }
  return erased;
}
