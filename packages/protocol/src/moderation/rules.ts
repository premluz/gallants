// Who may impose and review a sanction (ADR-028, decisions 4 and 6).
import type { SignedEvent } from "../envelope.ts";
import type { Action } from "../permissions.ts";
import { ORDER_SCOPE } from "../reducers/skills.ts";
import type { SanctionRules } from "./sanctions.ts";

/**
 * A Circle's Wardens and Stewards impose and its Stewards review; in the Order both
 * need `manage_order` (decisions 4 and 6).
 */
export function sanctionRules(
  allows: (event: SignedEvent, action: Action) => boolean,
): SanctionRules {
  const inOrder = (event: SignedEvent) => event.header.scope === ORDER_SCOPE;
  return {
    imposes: (event) =>
      allows(event, inOrder(event) ? "manage_order" : "handle_flags"),
    reviews: (event) =>
      allows(event, inOrder(event) ? "manage_order" : "manage_members"),
  };
}
