import type { SignedEvent } from "./envelope.ts";
import { EVENT, readText } from "./schemas.ts";

/** The stored form of a redacted event: header and signature stay, payload bytes go. */
export function withoutPayload(event: SignedEvent): SignedEvent {
  return { ...event, payload: null };
}

function redactionTarget(
  redaction: SignedEvent,
  byId: ReadonlyMap<string, SignedEvent>,
): SignedEvent | undefined {
  if (redaction.header.type !== EVENT.redacted || redaction.payload === null) {
    return undefined;
  }
  const target = byId.get(readText(redaction.payload, "target"));
  if (target === undefined) return undefined;
  // In this experiment only the author may erase their own event. A redaction is
  // never itself redactable: undoing an erasure must not be possible.
  const sameAuthor = target.header.author === redaction.header.author;
  const sameScope = target.header.scope === redaction.header.scope;
  const erasable = target.header.type !== EVENT.redacted;
  return sameAuthor && sameScope && erasable ? target : undefined;
}

/** Removes the payload of every event named by a valid redaction event (REQ-024). */
export function honorRedactions(events: readonly SignedEvent[]): SignedEvent[] {
  const byId = new Map(events.map((event) => [event.id, event]));
  const redacted = new Set<string>();
  for (const event of events) {
    const target = redactionTarget(event, byId);
    if (target !== undefined) redacted.add(target.id);
  }
  return events.map((event) =>
    redacted.has(event.id) ? withoutPayload(event) : event,
  );
}
