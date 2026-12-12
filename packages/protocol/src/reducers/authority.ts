import { indexDeclarations } from "../circles/declarations.ts";
import { foundingKeyOf, rootOfScope } from "../circles/scope.ts";
import type { Hex } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import { sanctionRules } from "../moderation/rules.ts";
import { indexSanctions, type Sanctions } from "../moderation/sanctions.ts";
import type { Action, Role } from "../permissions.ts";
import { roleAllows } from "../permissions.ts";
import { EVENT } from "../schemas.ts";
import { granteeOf, groupBy, roleOf } from "./grantFields.ts";

export const GRANTING_ACTION: Action = "manage_members";

/** Roles that handle other people's personal data (REQ-122, ADR-020 decision 8). */
const SENSITIVE_ROLES: ReadonlySet<Role> = new Set([
  "warden",
  "marshal",
  "steward",
]);
export const VOUCHES_FOR_GALLANT = 2;

export type Authority = {
  /** Whether the event's author held a role allowing the action when they made it. */
  allows(event: SignedEvent, action: Action): boolean;
  /** Whether a valid revocation exists for the grant, at any time. */
  isRevoked(grant: SignedEvent): boolean;
  /** An authorized grantor and, for a Circle's `gallant` grant, two vouches before it. */
  stands(grant: SignedEvent): boolean;
  /** Whether `persona` could act for `action` in `scope` at `lamport`, at time `at`. */
  canActThrough(
    grantId: Hex,
    scope: string,
    persona: Hex,
    lamport: number,
    action: Action,
    at: number,
  ): boolean;
  /**
   * Whether `persona` holds `role` in `scope` now, as reads need (ADR-020, decision 9).
   * Reducers have no clock: a suspension counts only when the caller passes `now`.
   */
  holds(scope: string, persona: Hex, role: Role, now?: number): boolean;
  /** Gallant status and the named visor just below `lamport` (REQ-039). */
  isNamedGallantAt(scope: string, persona: Hex, lamport: number): boolean;
  /** Sanctions in force, which also stop a member's grants (ADR-028, decision 5). */
  sanctions: Sanctions;
};

const isCircle = (scope: string) => foundingKeyOf(scope) !== null;

/**
 * Authority is derived from events alone (REQ-026). `orderRoot` ends the chain of
 * grants in the Order and persona scopes; a Circle's chain ends at the founding key its
 * scope is named by (ADR-020). A revocation stops events with a higher lamport than its
 * own, so a decision never depends on arrival order. Every step of the recursion moves
 * to a strictly lower lamport, so it terminates.
 */
export function buildAuthority(
  events: readonly SignedEvent[],
  orderRoot: Hex,
): Authority {
  const grantEvents = events.filter((e) => e.header.type === EVENT.roleGranted);
  const grants = new Map(grantEvents.map((event) => [event.id, event]));
  const grantsHeld = groupBy(grantEvents, (grant) => {
    const grantee = granteeOf(grant);
    return grantee === null ? null : `${grant.header.scope}|${grantee}`;
  });
  const revocations = groupBy(
    events.filter((event) => event.header.type === EVENT.roleRevoked),
    (event) => event.header.entity,
  );
  const declarations = indexDeclarations(events);
  const memo = new Map<string, boolean>();
  const standing = new Map<string, boolean>();
  const rootOf = (scope: string) => rootOfScope(scope, orderRoot);
  const sanctions = indexSanctions(events, sanctionRules(allows));

  // The lamport test comes first: it is what keeps the recursion moving downwards.
  const revokedBefore = (grant: SignedEvent, lamport: number): boolean =>
    (revocations.get(grant.header.entity) ?? []).some(
      (revocation) =>
        revocation.header.lamport < lamport &&
        revocation.header.scope === grant.header.scope &&
        allows(revocation, GRANTING_ACTION),
    );

  // ADR-020 decision 7; grants by the founding key are exempt.
  function hasVouches(grant: SignedEvent, grantee: string): boolean {
    const { scope, author, lamport } = grant.header;
    if (!isCircle(scope) || author === rootOf(scope)) return true;
    const vouchers = declarations
      .vouchesFor(scope, grantee, lamport)
      .filter((vouch) => allows(vouch, "vouch"))
      .map((vouch) => vouch.header.author);
    return new Set(vouchers).size >= VOUCHES_FOR_GALLANT;
  }

  function stands(grant: SignedEvent): boolean {
    const known = standing.get(grant.id);
    if (known !== undefined) return known;
    const grantee = granteeOf(grant);
    const decision =
      grantee !== null &&
      allows(grant, GRANTING_ACTION) &&
      (roleOf(grant) !== "gallant" || hasVouches(grant, grantee));
    standing.set(grant.id, decision);
    return decision;
  }

  const isGallantBefore = (scope: string, persona: string, lamport: number) =>
    (grantsHeld.get(`${scope}|${persona}`) ?? []).some(
      (grant) =>
        roleOf(grant) === "gallant" &&
        grant.header.lamport < lamport &&
        stands(grant) &&
        !revokedBefore(grant, lamport),
    );

  // ADR-020 decision 8, checked each time the role is used, so a visor changed back to
  // masked or a Gallant status revoked stops the role from then on.
  function isQualified(grant: SignedEvent, holder: string, lamport: number) {
    const { scope, author } = grant.header;
    const role = roleOf(grant);
    if (!isCircle(scope) || role === null || !SENSITIVE_ROLES.has(role)) {
      return true;
    }
    if (!declarations.isNamedBefore(scope, holder, lamport)) return false;
    return author === rootOf(scope) || isGallantBefore(scope, holder, lamport);
  }

  function usable(
    grant: SignedEvent,
    persona: string,
    lamport: number,
    action: Action,
    at: number,
  ): boolean {
    const role = roleOf(grant);
    return (
      role !== null &&
      roleAllows(role, action) &&
      granteeOf(grant) === persona &&
      // The author must have seen the grant before acting on it.
      grant.header.lamport < lamport &&
      stands(grant) &&
      !revokedBefore(grant, lamport) &&
      isQualified(grant, persona, lamport) &&
      !sanctions.barredAt(grant.header.scope, persona, lamport, at)
    );
  }

  const decide = (event: SignedEvent, action: Action): boolean => {
    const { scope, author, lamport, auth, created_at } = event.header;
    if (author === rootOf(scope) && action === GRANTING_ACTION) return true;
    const grant = auth === null ? undefined : grants.get(auth);
    if (grant === undefined || grant.header.scope !== scope) return false;
    return usable(grant, author, lamport, action, created_at);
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
    stands,
    canActThrough(grantId, scope, persona, lamport, action, at) {
      const grant = grants.get(grantId);
      if (grant === undefined || grant.header.scope !== scope) return false;
      return usable(grant, persona, lamport, action, at);
    },
    isNamedGallantAt: (scope, persona, lamport) =>
      declarations.isNamedBefore(scope, persona, lamport) &&
      isGallantBefore(scope, persona, lamport),
    sanctions,
    holds: (scope, persona, role, now) =>
      sanctions.clearNow(scope, persona, now) &&
      (grantsHeld.get(`${scope}|${persona}`) ?? []).some(
        (grant) =>
          roleOf(grant) === role &&
          stands(grant) &&
          !revokedBefore(grant, Number.POSITIVE_INFINITY) &&
          isQualified(grant, persona, Number.POSITIVE_INFINITY),
      ),
  };
}
