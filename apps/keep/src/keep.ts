import {
  EVENT,
  type Hex,
  parseEvent,
  reduceEvents,
  type SignedEvent,
  verifyEvent,
} from "@gallants/protocol";
import {
  integer,
  type PullPage,
  type PushOutcome,
  type SqlDriver,
  text,
} from "@gallants/store";

export const PAGE_SIZE = 500;

/** Reducer skip reasons that mean the author had no right to the change (TEST-009). */
const REFUSED = new Set(["unauthorized", "not_owner"]);

/** Events that decide who holds which role; every authorization check needs them. */
const AUTHORITY_TYPES = [EVENT.roleGranted, EVENT.roleRevoked, EVENT.redacted];

const SCHEMA: readonly string[] = [
  `create table if not exists keep_events (
     seq integer primary key autoincrement,
     id text not null unique,
     scope text not null,
     type text not null,
     entity text not null,
     author text not null,
     body text not null
   )`,
  "create index if not exists keep_events_scope on keep_events (scope, seq)",
  "create index if not exists keep_events_entity on keep_events (scope, entity)",
  "create index if not exists keep_events_type on keep_events (scope, type)",
  "create index if not exists keep_events_author on keep_events (author)",
];

function idOf(input: unknown): string {
  if (typeof input === "object" && input !== null && "id" in input) {
    return typeof input.id === "string" ? input.id : "";
  }
  return "";
}

/**
 * A minimal Keep for EXP-004: verifies, de-duplicates and authorizes pushed events,
 * and serves them back per scope in arrival order. Authorization reduces the whole
 * scope per event, which is fine for the experiment and too slow for production.
 */
/** A scope gained events; `cursor` is its newest position (SPEC-005 `subscribe`). */
export type Arrival = { scope: string; cursor: string };

export class Keep {
  private readonly db: SqlDriver;
  private readonly root: Hex;
  private readonly listeners = new Set<(arrival: Arrival) => void>();

  constructor(db: SqlDriver, root: Hex) {
    db.transaction(() => {
      for (const statement of SCHEMA) db.run(statement);
    });
    this.db = db;
    this.root = root;
  }

  /** Listeners run after the events are committed and must not throw. */
  onArrival(listener: (arrival: Arrival) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  push(inputs: readonly unknown[]): PushOutcome[] {
    const arrivals = new Map<string, string>();
    const outcomes = inputs.map((input) =>
      this.db.transaction(() => this.pushOne(input, arrivals)),
    );
    for (const [scope, cursor] of arrivals) {
      for (const listener of this.listeners) listener({ scope, cursor });
    }
    return outcomes;
  }

  /**
   * The scopes a persona may read, for `hello`. Circle membership is not modelled yet,
   * so a Circle counts when the persona was granted a role in it or wrote to it.
   */
  scopesFor(persona: Hex): string[] {
    const circles = this.db
      .all(
        `select distinct scope from keep_events
         where scope like 'circle:%'
           and (author = ? or (type = ? and json_extract(body, '$.payload.grantee') = ?))
         order by scope`,
        [persona, EVENT.roleGranted, persona],
      )
      .map((row) => text(row, "scope"));
    return ["order", `persona:${persona}`, ...circles];
  }

  pull(scope: string, cursor: string | null): PullPage {
    const after = cursor === null ? 0 : Number(cursor);
    if (!Number.isSafeInteger(after) || after < 0) {
      throw new Error(`cursor ${cursor} is not a position in this Keep`);
    }
    const rows = this.db.all(
      "select seq, body from keep_events where scope = ? and seq > ? order by seq limit ?",
      [scope, after, PAGE_SIZE + 1],
    );
    const page = rows.slice(0, PAGE_SIZE);
    const last = page.at(-1);
    return {
      events: page.map((row) => JSON.parse(text(row, "body"))),
      cursor: String(last === undefined ? after : integer(last, "seq")),
      more: rows.length > PAGE_SIZE,
    };
  }

  private pushOne(input: unknown, arrivals: Map<string, string>): PushOutcome {
    const verdict = verifyEvent(input);
    if (verdict.status === "rejected") {
      return { id: idOf(input), status: "rejected", reason: verdict.reason };
    }
    const event =
      verdict.status === "valid" ? verdict.event : parseEvent(input);
    if (event === null) {
      return {
        id: idOf(input),
        status: "rejected",
        reason: "envelope_version",
      };
    }
    if (
      this.db.all("select 1 from keep_events where id = ?", [event.id]).length >
      0
    ) {
      return { id: event.id, status: "duplicate" };
    }
    const refusal = this.refusal(event);
    if (refusal !== null)
      return { id: event.id, status: "rejected", reason: refusal };
    this.db.run(
      "insert into keep_events (id, scope, type, entity, author, body) values (?, ?, ?, ?, ?, ?)",
      [
        event.id,
        event.header.scope,
        event.header.type,
        event.header.entity,
        event.header.author,
        JSON.stringify(event),
      ],
    );
    const [row] = this.db.all("select seq from keep_events where id = ?", [
      event.id,
    ]);
    if (row === undefined)
      throw new Error(`event ${event.id} vanished on insert`);
    arrivals.set(event.header.scope, String(integer(row, "seq")));
    return { id: event.id, status: "accepted" };
  }

  /**
   * Reduces only what can decide this event: its own entity and the scope's role
   * and redaction events. Reducing the whole scope per event was quadratic.
   */
  private refusal(event: SignedEvent): string | null {
    const { scope, entity } = event.header;
    const marks = AUTHORITY_TYPES.map(() => "?").join(", ");
    const relevant = this.db
      .all(
        `select body from keep_events
         where scope = ? and (entity = ? or type in (${marks}))`,
        [scope, entity, ...AUTHORITY_TYPES],
      )
      .map((row) => {
        const stored = parseEvent(JSON.parse(text(row, "body")));
        if (stored === null) throw new Error("a stored event is corrupt");
        return stored;
      });
    const reason = reduceEvents([...relevant, event], this.root).skipped[
      event.id
    ];
    return reason !== undefined && REFUSED.has(reason) ? reason : null;
  }
}
