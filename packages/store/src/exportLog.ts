// What a Steward's export holds from the event log (ADR-028, decision 12): every event
// of the Circle this device holds with its payload, in protocol order. A redacted or
// removed event has lost its payload and is left out; a refused one never counted.
import { parseEvent, type SignedEvent } from "@gallants/protocol";
import { type SqlDriver, text } from "./sql.ts";

export function readableEvents(db: SqlDriver, scope: string): SignedEvent[] {
  return db
    .all(
      "select body from events where scope = ? and status != 'rejected' order by lamport, id",
      [scope],
    )
    .flatMap((row) => {
      const event = parseEvent(JSON.parse(text(row, "body")));
      if (event === null) throw new Error("a kept event does not parse");
      return event.payload === null ? [] : [event];
    });
}
