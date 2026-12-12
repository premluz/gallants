import {
  type Hex,
  parseEvent,
  type Readers,
  reduceEvents,
  type ScopeState,
  type SignedEvent,
  scopeReaders,
} from "@gallants/protocol";
import { type SqlDriver, text } from "./sql.ts";

/**
 * Read models are derived from the log and cached in memory per scope. Persisting them
 * needs a validated schema for ScopeState; that choice is left to TASK-012 (PROG-012).
 * Rejected events are left out, which is how a rejection rolls back (REQ-049).
 */
export class ReadModels {
  private readonly cache = new Map<string, ScopeState>();
  private readonly db: SqlDriver;
  private readonly root: Hex;

  constructor(db: SqlDriver, root: Hex) {
    this.db = db;
    this.root = root;
  }

  invalidate(scopes: Iterable<string>): void {
    for (const scope of scopes) this.cache.delete(scope);
  }

  get(scope: string): ScopeState {
    const cached = this.cache.get(scope);
    if (cached !== undefined) return cached;
    const state = reduceEvents(this.logOf(scope), this.root);
    this.cache.set(scope, state);
    return state;
  }

  /** Not cached: it is asked for once per screen, not per event. */
  readers(scope: string): Readers {
    return scopeReaders(this.logOf(scope), scope, this.root);
  }

  /** The scope's log, rejected events left out, for what derives from it whole. */
  events(scope: string): SignedEvent[] {
    return this.logOf(scope);
  }

  private logOf(scope: string): SignedEvent[] {
    const rows = this.db.all(
      "select id, body from events where scope = ? and status != 'rejected'",
      [scope],
    );
    return rows.map((row) => {
      const event = parseEvent(JSON.parse(text(row, "body")));
      if (event === null) {
        throw new Error(`event ${text(row, "id")} is corrupt in the store`);
      }
      return event;
    });
  }
}
