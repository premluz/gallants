import type { SignedEvent } from "./envelope.ts";

/** The only ordering reducers may use: lamport clock, then event id (REQ-023). */
export function compareEvents(a: SignedEvent, b: SignedEvent): number {
  if (a.header.lamport !== b.header.lamport) {
    return a.header.lamport - b.header.lamport;
  }
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

export function orderedUnique(events: readonly SignedEvent[]): SignedEvent[] {
  const byId = new Map<string, SignedEvent>();
  for (const event of events) {
    const seen = byId.get(event.id);
    // A copy that still has its payload wins, so a set reduces the same whichever
    // copy arrived first; honoring the redaction event strips it again.
    if (seen === undefined || seen.payload === null) byId.set(event.id, event);
  }
  return [...byId.values()].sort(compareEvents);
}
