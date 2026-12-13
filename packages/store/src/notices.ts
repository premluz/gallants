// Notifications on the device (ADR-029, decisions 1 and 3): derived from the synced
// log by the protocol's table each time they are read. Only two things are kept, and
// only here: which events arrived in a first pull of their scope (the baseline), and
// which notifications were read. Neither is synced.
import {
  EVENT,
  type Hex,
  type Notification,
  notificationsFor,
  type SignedEvent,
} from "@gallants/protocol";
import type { ReadModels } from "./read-models.ts";
import { type SqlDriver, text } from "./sql.ts";

export const NOTICE_TABLES: readonly string[] = [
  "create table if not exists notice_baseline (event text primary key)",
  "create table if not exists notice_reads (key text primary key, at integer not null)",
];

export type DeviceNotice = Notification & { read: boolean };

export type DeviceNotices = {
  /** The persona's notifications in the scope at `now`, newest first. */
  list(scope: string, persona: Hex): DeviceNotice[];
  markRead(keys: readonly string[]): void;
};

/**
 * Whether the device holds this persona's own request to join the scope. A persona
 * who asked to join can pull the Circle only once admitted, so the admission it waits
 * for always arrives in a first pull (ADR-030).
 */
export function awaitsAdmission(
  db: SqlDriver,
  scope: string,
  persona: Hex,
): boolean {
  const held = db.all(
    "select 1 from events where scope = ? and type = ? and author = ? limit 1",
    [scope, EVENT.membershipJoined, persona],
  );
  return held.length > 0;
}

const isAdmissionOf = (event: SignedEvent, persona: Hex | null) =>
  persona !== null &&
  event.header.type === EVENT.membershipAdmitted &&
  event.payload?.member === persona;

/**
 * Events stored by a pull that began with no cursor raise nothing (ADR-029, decision
 * 3), but for the admission of `awaited`, the persona this device asked to join as.
 */
export function noteBaseline(
  db: SqlDriver,
  events: readonly SignedEvent[],
  awaited: Hex | null,
): void {
  db.transaction(() => {
    for (const event of events) {
      if (isAdmissionOf(event, awaited)) continue;
      db.run(
        "insert into notice_baseline (event) values (?) on conflict do nothing",
        [event.id],
      );
    }
  });
}

function baselineOf(db: SqlDriver, scope: string): Set<string> {
  const rows = db.all(
    `select b.event from notice_baseline b join events e on e.id = b.event
     where e.scope = ?`,
    [scope],
  );
  return new Set(rows.map((row) => text(row, "event")));
}

function readKeys(db: SqlDriver): Set<string> {
  return new Set(
    db.all("select key from notice_reads").map((row) => text(row, "key")),
  );
}

export function deviceNotices(
  db: SqlDriver,
  models: ReadModels,
  now: () => number,
): DeviceNotices {
  return {
    list: (scope, persona) => {
      const readers = models.readers(scope);
      const baseline = baselineOf(db, scope);
      const read = readKeys(db);
      return notificationsFor({
        scope,
        events: models.events(scope),
        state: models.get(scope),
        to: { persona, holds: (role) => readers.holds(persona, role) },
        now: now(),
        isBaseline: (id) => baseline.has(id),
      }).map((notice) => ({ ...notice, read: read.has(notice.key) }));
    },
    markRead: (keys) => {
      const at = now();
      db.transaction(() => {
        for (const key of keys) {
          db.run(
            "insert into notice_reads (key, at) values (?, ?) on conflict do nothing",
            [key, at],
          );
        }
      });
    },
  };
}
