import type { SignedEvent } from "./envelope.ts";
import { EVENT, readText } from "./schemas.ts";

/** The stored form of a redacted event: header and signature stay, payload bytes go. */
export function withoutPayload(event: SignedEvent): SignedEvent {
  return { ...event, payload: null };
}

/** What a redaction asks a store to erase: one event, if the redaction's signer wrote it there. */
export type Erasure = { target: string; author: string; scope: string };

export function erasureOf(event: SignedEvent): Erasure | null {
  if (event.header.type !== EVENT.redacted || event.payload === null)
    return null;
  const { author, scope } = event.header;
  return { target: readText(event.payload, "target"), author, scope };
}

/**
 * In this experiment only the author may erase their own event, in its own scope. A
 * redaction is never itself redactable: undoing an erasure must not be possible.
 */
export function mayErase(
  target: { author: string; scope: string; type: string },
  erasure: Erasure,
): boolean {
  return (
    target.author === erasure.author &&
    target.scope === erasure.scope &&
    target.type !== EVENT.redacted
  );
}

function redactionTarget(
  redaction: SignedEvent,
  byId: ReadonlyMap<string, SignedEvent>,
): SignedEvent | undefined {
  const erasure = erasureOf(redaction);
  if (erasure === null) return undefined;
  const target = byId.get(erasure.target);
  if (target === undefined) return undefined;
  const { author, scope, type } = target.header;
  return mayErase({ author, scope, type }, erasure) ? target : undefined;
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
