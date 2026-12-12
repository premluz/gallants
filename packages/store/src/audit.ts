// A Circle's audit log on the device (ADR-028, decisions 7 and 8): the headers
// `GET /audit` serves, payloads withheld, and the Keep's first-delivery records. They
// are kept apart from the event log, so a withheld payload never reads as a redaction,
// and they read offline as they last synced. A header that does not verify is dropped.
import { parseEvent, type SignedEvent, verifyEvent } from "@gallants/protocol";
import { readableEvents } from "./exportLog.ts";
import { integer, type SqlDriver, text } from "./sql.ts";

export const AUDIT_TABLES: readonly string[] = [
  `create table if not exists audit_headers (
     id text primary key,
     scope text not null,
     lamport integer not null,
     body text not null
   )`,
  "create index if not exists audit_headers_scope on audit_headers (scope, lamport)",
  `create table if not exists audit_deliveries (
     event text not null,
     persona text not null,
     at integer not null,
     primary key (event, persona)
   )`,
  `create table if not exists audit_cursors (
     keep text not null,
     scope text not null,
     cursor text not null,
     synced_at integer not null,
     primary key (keep, scope)
   )`,
];

export type Delivery = { event: string; persona: string; at: number };

export type AuditPage = {
  headers: SignedEvent[];
  deliveries: Delivery[];
  cursor: string;
  more: boolean;
};

export type AuditLog = {
  headers: SignedEvent[];
  deliveries: Delivery[];
  /** When this device last synced the log; null if never. */
  syncedAt: number | null;
};

/** What reads a page of `GET /audit`; the HTTP transport is one. */
export type AuditSource = {
  keep: string;
  audit(scope: string, cursor: string | null): Promise<unknown>;
};

function fail(what: string): never {
  throw new Error(`the Keep sent a malformed audit ${what}`);
}

function record(value: unknown, what: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return fail(what);
  }
  return Object.fromEntries(Object.entries(value));
}

function parseDelivery(value: unknown): Delivery {
  const { event, persona, at } = record(value, "delivery");
  if (typeof event !== "string" || typeof persona !== "string")
    fail("delivery");
  if (typeof at !== "number") fail("delivery time");
  return { event, persona, at };
}

/** Headers that verify alone; the rest are dropped, as a pull drops them. */
export function parseAuditPage(value: unknown): AuditPage {
  const { headers, deliveries, cursor, more } = record(value, "page");
  if (!Array.isArray(headers) || !Array.isArray(deliveries)) fail("page");
  if (typeof cursor !== "string" || typeof more !== "boolean") fail("cursor");
  const verified = headers.flatMap((header) => {
    const verdict = verifyEvent(header);
    return verdict.status === "valid" ? [verdict.event] : [];
  });
  return {
    headers: verified,
    deliveries: deliveries.map(parseDelivery),
    cursor,
    more,
  };
}

function keepPage(
  db: SqlDriver,
  where: { keep: string; scope: string; at: number },
  page: AuditPage,
): void {
  db.transaction(() => {
    for (const event of page.headers) {
      db.run(
        "insert into audit_headers (id, scope, lamport, body) values (?, ?, ?, ?) on conflict (id) do nothing",
        [event.id, where.scope, event.header.lamport, JSON.stringify(event)],
      );
    }
    for (const { event, persona, at } of page.deliveries) {
      db.run(
        "insert into audit_deliveries (event, persona, at) values (?, ?, ?) on conflict (event, persona) do nothing",
        [event, persona, at],
      );
    }
    db.run(
      `insert into audit_cursors (keep, scope, cursor, synced_at) values (?, ?, ?, ?)
       on conflict (keep, scope) do update set cursor = excluded.cursor, synced_at = excluded.synced_at`,
      [where.keep, where.scope, page.cursor, where.at],
    );
  });
}

function cursorOf(db: SqlDriver, keep: string, scope: string): string | null {
  const [row] = db.all(
    "select cursor from audit_cursors where keep = ? and scope = ?",
    [keep, scope],
  );
  return row === undefined ? null : text(row, "cursor");
}

/** Pages the Circle's log from where the last sync stopped; returns headers kept. */
export async function syncAudit(
  db: SqlDriver,
  source: AuditSource,
  scope: string,
  now: () => number,
): Promise<number> {
  let kept = 0;
  for (let more = true; more; ) {
    const cursor = cursorOf(db, source.keep, scope);
    const page = parseAuditPage(await source.audit(scope, cursor));
    keepPage(db, { keep: source.keep, scope, at: now() }, page);
    kept += page.headers.length;
    more = page.more;
  }
  return kept;
}

export function auditLog(db: SqlDriver, scope: string): AuditLog {
  const headers = db
    .all(
      "select body from audit_headers where scope = ? order by lamport, id",
      [scope],
    )
    .map((row) => {
      const event = parseEvent(JSON.parse(text(row, "body")));
      if (event === null) throw new Error("a kept audit header does not parse");
      return event;
    });
  const deliveries = db
    .all(
      `select d.event, d.persona, d.at from audit_deliveries d
       join audit_headers h on h.id = d.event where h.scope = ? order by d.at`,
      [scope],
    )
    .map((row) => ({
      event: text(row, "event"),
      persona: text(row, "persona"),
      at: integer(row, "at"),
    }));
  const [synced] = db.all(
    "select max(synced_at) as at from audit_cursors where scope = ?",
    [scope],
  );
  const at = synced?.at;
  return { headers, deliveries, syncedAt: typeof at === "number" ? at : null };
}

/** The audit log and the export, bound to one device's database. */
export function deviceAudit(db: SqlDriver, now: () => number) {
  return {
    log: (scope: string) => auditLog(db, scope),
    sync: (source: AuditSource, scope: string) =>
      syncAudit(db, source, scope, now),
    readable: (scope: string) => readableEvents(db, scope),
  };
}

export type DeviceAudit = ReturnType<typeof deviceAudit>;
