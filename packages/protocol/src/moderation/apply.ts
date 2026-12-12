// How moderation shapes what the other reducers see (ADR-028, decisions 3 and 5).
import type { Hex } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import { orderedUnique } from "../order.ts";
import { honorRedactions } from "../redaction.ts";
import { type Authority, buildAuthority } from "../reducers/authority.ts";
import { isKnownType } from "../schemas.ts";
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

/**
 * Whether a suspension holds `event` back at the Keep's own clock `now`, so a device
 * cannot date its way past the end (decision 5). `events` holds the scope's authority
 * and sanction log.
 */
export function heldBackAt(
  events: readonly SignedEvent[],
  orderRoot: Hex,
  event: SignedEvent,
  now: number,
): boolean {
  if (OPEN_TO_SUSPENDED.has(event.header.type)) return false;
  const ordered = honorRedactions(orderedUnique([...events, event])).filter(
    (known) => isKnownType(known.header.type),
  );
  const { scope, author, lamport } = event.header;
  const { sanctions } = buildAuthority(ordered, orderRoot);
  return sanctions.suspendedAt(scope, author, lamport, now);
}
