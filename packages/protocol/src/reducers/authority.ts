import type { Hex } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import { type Action, isRole, roleAllows } from "../permissions.ts";
import { EVENT, readText } from "../schemas.ts";

export const GRANTING_ACTION: Action = "manage_members";

export type Authority = {
  /** Whether the event's author held a role allowing the action when they made it. */
  allows(event: SignedEvent, action: Action): boolean;
  /** Whether a valid revocation exists for the grant, at any time. */
  isRevoked(grant: SignedEvent): boolean;
};

function groupByEntity(
  events: readonly SignedEvent[],
): Map<string, SignedEvent[]> {
  const groups = new Map<string, SignedEvent[]>();
  for (const event of events) {
    const group = groups.get(event.header.entity) ?? [];
    group.push(event);
    groups.set(event.header.entity, group);
  }
  return groups;
}

function grantCovers(
  grant: SignedEvent,
  event: SignedEvent,
  action: Action,
): boolean {
  if (grant.payload === null) return false;
  const role = grant.payload.role;
  return (
    grant.header.scope === event.header.scope &&
    // The author must have seen the grant before acting on it.
    grant.header.lamport < event.header.lamport &&
    readText(grant.payload, "grantee") === event.header.author &&
    isRole(role) &&
    roleAllows(role, action)
  );
}

/**
 * Authority is derived from events alone (REQ-026). `root` is the founding key of the
 * scope, where every chain of grants ends. A revocation stops events with a higher
 * lamport than its own, so a decision never depends on arrival order. Every step of
 * the recursion moves to a strictly lower lamport, so it terminates.
 */
export function buildAuthority(
  events: readonly SignedEvent[],
  root: Hex,
): Authority {
  const grants = new Map(
    events
      .filter((event) => event.header.type === EVENT.roleGranted)
      .map((event) => [event.id, event]),
  );
  const revocations = groupByEntity(
    events.filter((event) => event.header.type === EVENT.roleRevoked),
  );
  const memo = new Map<string, boolean>();

  // The lamport test comes first: it is what keeps the recursion moving downwards.
  const revokedBefore = (grant: SignedEvent, lamport: number): boolean =>
    (revocations.get(grant.header.entity) ?? []).some(
      (revocation) =>
        revocation.header.lamport < lamport &&
        revocation.header.scope === grant.header.scope &&
        allows(revocation, GRANTING_ACTION),
    );

  const decide = (event: SignedEvent, action: Action): boolean => {
    if (event.header.author === root && action === GRANTING_ACTION) return true;
    const cited = event.header.auth;
    const grant = cited === null ? undefined : grants.get(cited);
    if (grant === undefined || !grantCovers(grant, event, action)) return false;
    if (!allows(grant, GRANTING_ACTION)) return false;
    return !revokedBefore(grant, event.header.lamport);
  };

  function allows(event: SignedEvent, action: Action): boolean {
    const key = `${event.id}:${action}`;
    const known = memo.get(key);
    if (known !== undefined) return known;
    const decision = decide(event, action);
    memo.set(key, decision);
    return decision;
  }

  return {
    allows,
    isRevoked: (grant) => revokedBefore(grant, Number.POSITIVE_INFINITY),
  };
}
