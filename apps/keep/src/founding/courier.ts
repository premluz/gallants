// Carries a signed event to a Keep, and reads the Order's clock from one. It signs in
// with a key made for the occasion, so the machine that sends never holds the founding
// key: the Keep judges an event by its author, not by who delivered it.
import { ORDER_SCOPE, parseEvent, type SignedEvent } from "@gallants/protocol";
import { HttpTransport, type PushOutcome } from "@gallants/store";
import { newKeyPair } from "./keyFile.ts";

/**
 * Sends `event` to the Keep at `keep`, which must serve the Order of the event's
 * author. A Keep that already holds the event answers `duplicate`, so sending twice
 * is harmless.
 */
export async function sendEvent(
  keep: string,
  event: SignedEvent,
): Promise<PushOutcome["status"]> {
  const transport = new HttpTransport(
    keep,
    newKeyPair(),
    undefined,
    event.header.author,
  );
  const [outcome] = await transport.push([event]);
  if (outcome === undefined) throw new Error("the Keep gave no outcome");
  if (outcome.status === "rejected") {
    throw new Error(`the Keep refused the event: ${outcome.reason}`);
  }
  return outcome.status;
}

/**
 * The highest clock value among the Order's events that any signed-in key may read,
 * which include its grants, recognitions and crafts. A revocation signed above it
 * leaves everything the grantee did so far standing.
 */
export async function orderClock(keep: string): Promise<number> {
  const transport = new HttpTransport(keep, newKeyPair());
  let highest = 0;
  let cursor: string | null = null;
  for (;;) {
    const page = await transport.pull(ORDER_SCOPE, cursor);
    for (const raw of page.events) {
      const event = parseEvent(raw);
      if (event === null) throw new Error("the Keep sent a malformed event");
      highest = Math.max(highest, event.header.lamport);
    }
    if (!page.more) return highest;
    cursor = page.cursor;
  }
}
