// Who may read an event (SPEC-003 visibility, ADR-020 decision 9). The Keep filters
// every pull with this rule and a device can hide with it, so both read one table
// (REQ-120). Headers are filtered with the payload: a reader never learns an unseen
// event exists.

import { reduceCircleLog } from "./circles/circleLog.ts";
import { foundingKeyOf } from "./circles/scope.ts";
import type { Hex } from "./crypto.ts";
import type { SignedEvent } from "./envelope.ts";
import { orderedUnique } from "./order.ts";
import { isRole, type Role } from "./permissions.ts";
import { honorRedactions } from "./redaction.ts";
import { buildAuthority } from "./reducers/authority.ts";
import { ORDER_SCOPE } from "./reducers/skills.ts";
import { isKnownType, namedKeys } from "./schemas.ts";

const ROLE_PREFIX = "role:";
const PARTICIPANTS = "participants";
// Members of the Order (ADR-025, decision 1); only meaningful in the Order's scope.
const ORDER_MEMBERS = "members";
// A Muster's organizers, the Circle's Stewards and those holding a place (ADR-026, 7).
const ATTENDEES = "attendees";
const NO_ATTENDEES: ReadonlySet<string> = new Set();
const OPEN_TO_SIGNED_IN = new Set(["public", "order"]);
// A visibility may name several audiences; any of them may read (ADR-021, decision 6).
const AUDIENCE_SEPARATOR = "+";

function audiencesOf(visibility: string): string[] {
  return visibility.split(AUDIENCE_SEPARATOR);
}

/** Whether reading the event can depend on who its entity names. */
export function namesParticipants(visibility: string): boolean {
  return audiencesOf(visibility).includes(PARTICIPANTS);
}

/** Whether reading the event needs the Muster's attendees, from `attendeesOf`. */
export function namesAttendees(visibility: string): boolean {
  return audiencesOf(visibility).includes(ATTENDEES);
}

/** What a scope's log says about its readers now. */
export type Readers = {
  /** A member of the scope's Circle: admitted and not gone. */
  isMember(persona: Hex): boolean;
  holds(persona: Hex, role: Role): boolean;
  /** Admitted to a recognized Circle or holding an Order grant (ADR-025, decision 1). */
  isOrderMember(persona: Hex): boolean;
};

/** Who is a member of the Order, as only a holder of every scope can tell. */
export type OrderMembers = (persona: Hex) => boolean;

/** A device holds no other persona's Circles, so it admits no one to `members`. */
export const NO_ORDER_MEMBERS: OrderMembers = () => false;

function known(events: readonly SignedEvent[]): SignedEvent[] {
  return honorRedactions(orderedUnique(events)).filter((event) =>
    isKnownType(event.header.type),
  );
}

/**
 * `events` must hold the scope's grants, revocations, redactions, sanctions and
 * membership log. With `now`, a suspended role holder reads as a member only
 * (ADR-028, decision 5); reducers have no clock, the Keep passes its own.
 */
export function scopeReaders(
  events: readonly SignedEvent[],
  scope: string,
  orderRoot: Hex,
  orderMembers: OrderMembers = NO_ORDER_MEMBERS,
  now?: number,
): Readers {
  const ordered = known(events);
  const authority = buildAuthority(ordered, orderRoot);
  // Skip reasons report what a change failed to do; reading needs only the outcome.
  const { memberships } = reduceCircleLog(ordered, authority, () => undefined);
  return {
    isMember: (persona) => memberships[persona]?.status === "member",
    holds: (persona, role) => authority.holds(scope, persona, role, now),
    isOrderMember: orderMembers,
  };
}

/** The personas an entity names: its authors and the keys its payloads carry. */
export function participantsOf(
  entityEvents: readonly SignedEvent[],
): Set<string> {
  const named = new Set<string>();
  for (const event of known(entityEvents)) {
    named.add(event.header.author);
    if (event.payload === null) continue;
    for (const key of namedKeys(event.header.type, event.payload)) {
      named.add(key);
    }
  }
  return named;
}

function inAudience(
  audience: string,
  scope: string,
  persona: Hex,
  readers: Readers,
  named: Named,
): boolean {
  if (OPEN_TO_SIGNED_IN.has(audience)) return true;
  if (audience === "circle") {
    return foundingKeyOf(scope) === null || readers.isMember(persona);
  }
  if (audience === PARTICIPANTS) return named.participants.has(persona);
  if (audience === ATTENDEES) {
    return named.attendees.has(persona) || readers.holds(persona, "steward");
  }
  if (audience === ORDER_MEMBERS) {
    return scope === ORDER_SCOPE && readers.isOrderMember(persona);
  }
  if (!audience.startsWith(ROLE_PREFIX)) return false;
  const role = audience.slice(ROLE_PREFIX.length);
  return isRole(role) && readers.holds(persona, role);
}

type Named = {
  participants: ReadonlySet<string>;
  attendees: ReadonlySet<string>;
};

/**
 * `participants` is the set for the event's entity; pass an empty set when
 * `namesParticipants` says the visibility does not need it. `attendees` likewise, by
 * `namesAttendees`; left out, only Stewards and the author read an `attendees` event.
 * Outside a Circle, `circle` means the scope's own readers. An unknown audience admits
 * no one but the author.
 */
export function canRead(
  event: SignedEvent,
  persona: Hex,
  readers: Readers,
  participants: ReadonlySet<string>,
  attendees: ReadonlySet<string> = NO_ATTENDEES,
): boolean {
  const { visibility, author, scope } = event.header;
  if (author === persona) return true;
  const named = { participants, attendees };
  return audiencesOf(visibility).some((audience) =>
    inAudience(audience, scope, persona, readers, named),
  );
}
