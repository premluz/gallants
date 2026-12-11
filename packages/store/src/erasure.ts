// The device honors redactions in its store as the Keep does (ADR-009, REQ-024): the
// payload bytes of an event its author redacted in its scope are deleted, the header
// and signature stay. The protocol's `mayErase` decides, as reducers do; either may
// arrive first, so a redaction is noted and a later target is filed erased.
import {
  erasureOf,
  mayErase,
  parseEvent,
  type SignedEvent,
  withoutPayload,
} from "@gallants/protocol";
import { type SqlDriver, text } from "./sql.ts";

export const ERASURES_TABLE = `create table if not exists erasures (
   target text not null, author text not null, scope text not null,
   primary key (target, author, scope)
 )`;

/** The form to file `event` in: without its payload if a noted redaction covers it. */
export function asFiled(db: SqlDriver, event: SignedEvent): SignedEvent {
  const { author, scope, type } = event.header;
  const isErased = db
    .all("select author, scope from erasures where target = ?", [event.id])
    .some((row) =>
      mayErase(
        { author, scope, type },
        {
          target: event.id,
          author: text(row, "author"),
          scope: text(row, "scope"),
        },
      ),
    );
  return isErased ? withoutPayload(event) : event;
}

/** After a redaction is filed: notes it, and erases its target if held. */
export function honorErasure(db: SqlDriver, event: SignedEvent): void {
  const erasure = erasureOf(event);
  if (erasure === null) return;
  db.run(
    "insert into erasures (target, author, scope) values (?, ?, ?) on conflict do nothing",
    [erasure.target, erasure.author, erasure.scope],
  );
  const [row] = db.all(
    "select author, scope, type, body from events where id = ?",
    [erasure.target],
  );
  if (row === undefined) return;
  const target = {
    author: text(row, "author"),
    scope: text(row, "scope"),
    type: text(row, "type"),
  };
  if (!mayErase(target, erasure)) return;
  const body: unknown = JSON.parse(text(row, "body"));
  const held = parseEvent(body);
  if (held === null) {
    throw new Error(
      `the store holds ${erasure.target} in a form it cannot read`,
    );
  }
  db.run("update events set body = ? where id = ?", [
    JSON.stringify(withoutPayload(held)),
    erasure.target,
  ]);
}
