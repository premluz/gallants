import { EVENT, type Hex } from "@gallants/protocol";
import { integer, type SqlDriver, text } from "./sql.ts";

export function countEvents(
  db: SqlDriver,
  scope: string,
  type?: string,
): number {
  const [row] =
    type === undefined
      ? db.all("select count(*) as n from events where scope = ?", [scope])
      : db.all(
          "select count(*) as n from events where scope = ? and type = ?",
          [scope, type],
        );
  return row === undefined ? 0 : integer(row, "n");
}

export function circlesJoinedBy(db: SqlDriver, author: Hex): string[] {
  return db
    .all(
      `select distinct scope from events
       where type = ? and author = ? and scope like 'circle:%' order by scope`,
      [EVENT.membershipJoined, author],
    )
    .map((row) => text(row, "scope"));
}

/**
 * Scopes where an event of this type by `author` still waits for the Keep: a Report
 * passed on waits in a Chapter its Warden never joined (ADR-022, decision 7).
 */
export function scopesAwaiting(
  db: SqlDriver,
  type: string,
  author: Hex,
): string[] {
  return db
    .all(
      `select distinct e.scope from outbox o join events e on e.id = o.event_id
       where e.type = ? and e.author = ? order by e.scope`,
      [type, author],
    )
    .map((row) => text(row, "scope"));
}

/** Entities in a scope with an event this device recorded that the Keep lacks. */
export function entitiesAwaiting(db: SqlDriver, scope: string): string[] {
  return db
    .all(
      `select distinct e.entity from outbox o join events e on e.id = o.event_id
       where e.scope = ? order by e.entity`,
      [scope],
    )
    .map((row) => text(row, "entity"));
}

/** Scopes holding an accepted event of this type, such as an agreement to assist. */
export function scopesHolding(db: SqlDriver, type: string): string[] {
  return db
    .all(
      `select distinct scope from events
       where type = ? and status = 'accepted' order by scope`,
      [type],
    )
    .map((row) => text(row, "scope"));
}

export function countEntity(db: SqlDriver, entity: string): number {
  const [row] = db.all("select count(*) as n from events where entity = ?", [
    entity,
  ]);
  return row === undefined ? 0 : integer(row, "n");
}

/**
 * Where a scope stands for an author who keeps one entity of a type in it, as a persona
 * keeps one profile: the highest clock value seen in the scope (SPEC-003: the next
 * event takes one more) and the author's latest event of that type, if any.
 */
export type EntityHead = {
  lamport: number;
  latest: { id: Hex; entity: Hex } | null;
};

export function entityHead(
  db: SqlDriver,
  where: { scope: string; type: string; author: Hex },
): EntityHead {
  const [top] = db.all(
    "select coalesce(max(lamport), 0) as n from events where scope = ?",
    [where.scope],
  );
  const [latest] = db.all(
    `select id, entity from events where scope = ? and type = ? and author = ?
     order by lamport desc, id desc limit 1`,
    [where.scope, where.type, where.author],
  );
  return {
    lamport: top === undefined ? 0 : integer(top, "n"),
    latest:
      latest === undefined
        ? null
        : { id: text(latest, "id"), entity: text(latest, "entity") },
  };
}

/** Scopes whose read model must drop an event the Keep refused. */
export function rejectedScopes(db: SqlDriver): string[] {
  return db
    .all("select distinct scope from events where status = 'rejected'")
    .map((row) => text(row, "scope"));
}
