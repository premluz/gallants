// What a departing member's device must redact (ADR-034, decision 1): the events the
// persona signed that still carry a payload and go with the account.
import { type Hex, leavesWithAccount, parseEvent } from "@gallants/protocol";
import { type SqlDriver, text } from "./sql.ts";

export type OwnPayload = { scope: string; id: string };

/** In creation order per scope, so the redactions follow what they redact. */
export function ownPayloads(db: SqlDriver, author: Hex): OwnPayload[] {
  const rows = db.all(
    `select id, scope, type, body from events
     where author = ? and status != 'rejected' order by scope, lamport, id`,
    [author],
  );
  const found: OwnPayload[] = [];
  for (const row of rows) {
    if (!leavesWithAccount(text(row, "type"))) continue;
    const id = text(row, "id");
    const event = parseEvent(JSON.parse(text(row, "body")));
    if (event === null) throw new Error(`event ${id} is corrupt in the store`);
    if (event.payload !== null) found.push({ scope: text(row, "scope"), id });
  }
  return found;
}
