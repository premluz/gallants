import type { SignedEvent } from "../envelope.ts";
import { EVENT, readText } from "../schemas.ts";
import { type Authority, GRANTING_ACTION } from "./authority.ts";

export type GrantState = {
  entity: string;
  scope: string;
  grantee: string | null;
  role: string | null;
  authorized: boolean;
  /** Authorized and, for a Circle's `gallant` grant, vouched for (ADR-020). */
  stands: boolean;
  revoked: boolean;
  removed: boolean;
};

/**
 * Add and revoke set, keyed by the id of the granting event; a revocation always wins.
 * A grant or revocation whose author could not grant is reported, so the Keep refuses
 * it (REQ-120). An unvouched Gallant grant is authorized and kept: vouches with lower
 * clock values may still arrive.
 */
export function reduceGrants(
  ordered: readonly SignedEvent[],
  authority: Authority,
  skip: (event: SignedEvent, reason: string) => void,
): { [grantId: string]: GrantState } {
  const grants: { [grantId: string]: GrantState } = {};
  for (const event of ordered) {
    const { type } = event.header;
    const isGrantingEvent =
      type === EVENT.roleGranted || type === EVENT.roleRevoked;
    if (isGrantingEvent && !authority.allows(event, GRANTING_ACTION)) {
      skip(event, "unauthorized");
    }
    if (type !== EVENT.roleGranted) continue;
    const { payload } = event;
    grants[event.id] = {
      entity: event.header.entity,
      scope: event.header.scope,
      grantee: payload === null ? null : readText(payload, "grantee"),
      role: payload === null ? null : readText(payload, "role"),
      authorized: authority.allows(event, GRANTING_ACTION),
      stands: authority.stands(event),
      revoked: authority.isRevoked(event),
      removed: payload === null,
    };
  }
  return grants;
}
