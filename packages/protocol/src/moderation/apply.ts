// How moderation shapes what the other reducers see (ADR-028, decisions 3 and 5).
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import type { Authority } from "../reducers/authority.ts";
import { REMOVAL_AUDIENCE } from "./forms.ts";
import { honorRemovals } from "./removal.ts";

/** What a suspended member may still do: appeal, leave, and erase their own events. */
const OPEN_TO_SUSPENDED: ReadonlySet<string> = new Set([
  EVENT.sanctionAppealed,
  EVENT.membershipLeft,
  EVENT.redacted,
]);

const removalStands = (authority: Authority) => (removal: SignedEvent) =>
  removal.header.visibility === REMOVAL_AUDIENCE &&
  authority.allows(removal, "handle_flags");

/**
 * Drops the events a suspension holds back, by their own `created_at` (the Keep
 * refuses forward-dated ones on sync), then erases what standing removals name.
 */
export function moderated(
  ordered: readonly SignedEvent[],
  authority: Authority,
  skip: (event: SignedEvent, reason: string) => void,
): SignedEvent[] {
  const kept = ordered.filter((event) => {
    const { type, scope, author, lamport, created_at } = event.header;
    if (OPEN_TO_SUSPENDED.has(type)) return true;
    const held = authority.sanctions.suspendedAt(
      scope,
      author,
      lamport,
      created_at,
    );
    if (held) skip(event, "suspended");
    return !held;
  });
  return honorRemovals(kept, removalStands(authority));
}
