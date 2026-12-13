import { type Checked, parseEvent, type SignedEvent } from "@gallants/protocol";
import { asFiled, honorErasure } from "./erasure.ts";
import { asRetained } from "./retention.ts";
import { optionalText, type SqlDriver, text } from "./sql.ts";
import type { PushOutcome } from "./wire.ts";

export type EventStatus = "pending" | "accepted" | "rejected";
type Origin = "local" | "remote";

export type IngestResult = {
  stored: number;
  duplicates: number;
  /** Events that failed verification, by reason; they are never stored. */
  refused: { [reason: string]: number };
};

function insert(
  db: SqlDriver,
  event: SignedEvent,
  origin: Origin,
  status: EventStatus,
): void {
  const { header } = event;
  db.run(
    `insert into events (id, scope, type, entity, author, lamport, created_at, body, origin, status)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      event.id,
      header.scope,
      header.type,
      header.entity,
      header.author,
      header.lamport,
      header.created_at,
      // A late event for a retired entity arrives empty; this device's own waits whole.
      JSON.stringify(
        origin === "remote"
          ? asRetained(db, asFiled(db, event))
          : asFiled(db, event),
      ),
      origin,
      status,
    ],
  );
}

function statusOf(db: SqlDriver, id: string): EventStatus | null {
  const [row] = db.all("select status from events where id = ?", [id]);
  if (row === undefined) return null;
  const status = text(row, "status");
  if (status === "pending" || status === "accepted" || status === "rejected") {
    return status;
  }
  throw new Error(`event ${id} has an unknown status ${status}`);
}

/** REQ-046: the event is in the log and the outbox before any network call. */
export function recordLocal(db: SqlDriver, event: SignedEvent): void {
  db.transaction(() => {
    insert(db, event, "local", "pending");
    db.run("insert into outbox (event_id) values (?)", [event.id]);
    honorErasure(db, event);
  });
}

function accept(db: SqlDriver, id: string): void {
  db.run("update events set status = 'accepted', reason = null where id = ?", [
    id,
  ]);
  db.run("delete from outbox where event_id = ?", [id]);
}

function ingestOne(
  db: SqlDriver,
  input: unknown,
  verdict: Checked,
  result: IngestResult,
): SignedEvent | null {
  if (verdict.kind === "rejected") {
    result.refused[verdict.reason] = (result.refused[verdict.reason] ?? 0) + 1;
    return null;
  }
  // Signature and hashes were checked off this thread; this re-reads the shape only.
  // Unknown types are kept and relayed (REQ-022); unknown envelopes cannot be stored.
  const event = parseEvent(input);
  if (event === null) {
    result.refused.envelope_version =
      (result.refused.envelope_version ?? 0) + 1;
    return null;
  }
  const known = statusOf(db, event.id);
  if (known === null) {
    insert(db, event, "remote", "accepted");
    honorErasure(db, event);
  } else if (known === "pending") accept(db, event.id);
  else {
    result.duplicates += 1;
    return null;
  }
  result.stored += 1;
  return event;
}

/**
 * Stores a page whose events were already verified: `verdicts[n]` belongs to
 * `page.events[n]`. REQ-048: receiving an event twice has no effect, and the cursor
 * moves in the same transaction as the events, so an interruption never skips or
 * repeats a page.
 */
export function ingest(
  db: SqlDriver,
  page: {
    keep: string;
    scope: string;
    events: readonly unknown[];
    cursor: string;
    at: number;
  },
  verdicts: readonly Checked[],
): { result: IngestResult; touched: Set<string>; fresh: SignedEvent[] } {
  if (verdicts.length !== page.events.length) {
    throw new Error(
      `${verdicts.length} verdicts for ${page.events.length} events from ${page.keep}`,
    );
  }
  const result: IngestResult = { stored: 0, duplicates: 0, refused: {} };
  // Events this device did not hold, or held only as its own unanswered writes.
  const fresh: SignedEvent[] = [];
  db.transaction(() => {
    page.events.forEach((input, n) => {
      const verdict = verdicts[n];
      if (verdict === undefined) throw new Error(`no verdict for event ${n}`);
      const event = ingestOne(db, input, verdict, result);
      if (event !== null) fresh.push(event);
    });
    db.run(
      `insert into cursors (keep, scope, cursor, synced_at) values (?, ?, ?, ?)
       on conflict (keep, scope) do update
       set cursor = excluded.cursor, synced_at = excluded.synced_at`,
      [page.keep, page.scope, page.cursor, page.at],
    );
  });
  const touched = new Set(fresh.map((event) => event.header.scope));
  return { result, touched, fresh };
}

/** REQ-049: a rejection leaves the event visible, with its reason, until discarded. */
export function settle(db: SqlDriver, outcomes: readonly PushOutcome[]): void {
  db.transaction(() => {
    for (const outcome of outcomes) {
      if (outcome.status === "rejected") {
        db.run(
          "update events set status = 'rejected', reason = ? where id = ?",
          [outcome.reason, outcome.id],
        );
        db.run("delete from outbox where event_id = ?", [outcome.id]);
      } else {
        accept(db, outcome.id);
      }
    }
  });
}

/** Removes a rejected event. Retrying means signing a corrected event and recording it. */
export function discard(db: SqlDriver, id: string): void {
  if (statusOf(db, id) !== "rejected") {
    throw new Error(
      `event ${id} is not rejected; only rejected events can be discarded`,
    );
  }
  db.run("delete from events where id = ?", [id]);
}

export function cursorFor(
  db: SqlDriver,
  keep: string,
  scope: string,
): string | null {
  const [row] = db.all(
    "select cursor from cursors where keep = ? and scope = ?",
    [keep, scope],
  );
  return row === undefined ? null : optionalText(row, "cursor");
}
