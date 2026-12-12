import { parseEvent, type SignedEvent } from "@gallants/protocol";
import { settle } from "./log.ts";
import { integer, type SqlDriver, text } from "./sql.ts";
import { restandOnSent } from "./standing.ts";
import type { KeepTransport } from "./wire.ts";

export const BACKOFF = {
  firstMs: 1_000,
  maxMs: 5 * 60_000,
  batchSize: 100,
} as const;

export function backoffMs(attempts: number): number {
  return Math.min(BACKOFF.maxMs, BACKOFF.firstMs * 2 ** attempts);
}

type Due = { id: string; event: SignedEvent };

/**
 * Creation order overall, which keeps creation order per entity (REQ-047). Only events
 * of the given scopes: a session belongs to one persona, and sending it another
 * persona's events would show the Keep that one device holds both (REQ-034).
 */
function dueBatch(
  db: SqlDriver,
  scopes: readonly string[],
  now: number,
): Due[] {
  if (scopes.length === 0) return [];
  const rows = db.all(
    `select o.event_id, e.body from outbox o join events e on e.id = o.event_id
     where o.next_at <= ? and e.scope in (${scopes.map(() => "?").join(", ")})
     order by o.seq limit ?`,
    [now, ...scopes, BACKOFF.batchSize],
  );
  return rows.map((row) => {
    const id = text(row, "event_id");
    const event = parseEvent(JSON.parse(text(row, "body")));
    if (event === null)
      throw new Error(`outbox event ${id} is corrupt in the store`);
    return { id, event };
  });
}

function postpone(db: SqlDriver, ids: readonly string[], now: number): void {
  db.transaction(() => {
    for (const id of ids) {
      const [row] = db.all("select attempts from outbox where event_id = ?", [
        id,
      ]);
      if (row === undefined) continue;
      const attempts = integer(row, "attempts") + 1;
      db.run("update outbox set attempts = ?, next_at = ? where event_id = ?", [
        attempts,
        now + backoffMs(attempts),
        id,
      ]);
    }
  });
}

export type DrainResult = { sent: number; failed: Error | null };

/**
 * Makes every waiting event due at once: the network came back, or the member asked.
 * The attempt counts stay, so a Keep that is still down is not hammered afterwards.
 */
export function makeDue(db: SqlDriver): void {
  db.run("update outbox set next_at = 0");
}

/**
 * Sends the due events of these scopes in batches until none is left or the Keep cannot
 * be reached. A failed batch is postponed with backoff and the error returned, never
 * dropped.
 */
export async function drainOutbox(
  db: SqlDriver,
  transport: KeepTransport,
  scopes: readonly string[],
  now: () => number,
): Promise<DrainResult> {
  let sent = 0;
  for (;;) {
    const batch = dueBatch(db, scopes, now());
    if (batch.length === 0) return { sent, failed: null };
    try {
      const events = batch.map((due) => due.event);
      const outcomes = await transport.push(events);
      settle(db, outcomes);
      restandOnSent(db, transport.keep, events, outcomes);
      sent += batch.length;
    } catch (error) {
      postpone(
        db,
        batch.map((due) => due.id),
        now(),
      );
      return {
        sent,
        failed: error instanceof Error ? error : new Error(String(error)),
      };
    }
  }
}
