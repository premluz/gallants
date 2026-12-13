// What the store's outbox answers for a scope, over the fake store's pending set.
import type { SignedEvent } from "@gallants/protocol";

export function awaitingIn(
  events: readonly SignedEvent[],
  pending: ReadonlySet<string>,
  scope: string,
): ReadonlySet<string> {
  return new Set(
    events
      .filter((event) => event.header.scope === scope && pending.has(event.id))
      .map((event) => event.header.entity),
  );
}
