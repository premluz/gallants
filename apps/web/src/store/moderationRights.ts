// What this device's persona may do in moderation in each Circle it joined, and in the
// Order, from the same table the Keep enforces (ADR-028, decisions 2, 4 and 6). The
// grant that allows an action is the one the event then carries.
import { type Hex, ORDER_SCOPE } from "@gallants/protocol";
import { heldGrant, type Joined } from "./chronicleRights.ts";
import type { CircleSource } from "./circleView.ts";
import type { ModerationRights } from "./moderationMessages.ts";

export function rightsOf(
  source: CircleSource,
  joined: Joined,
): ModerationRights {
  const state = source.state(joined.scope);
  const readers = source.readers(joined.scope);
  const grant = (action: Parameters<typeof heldGrant>[3]) =>
    heldGrant(state, readers, joined.persona, action);
  const flagsGrant = grant("handle_flags");
  return {
    ...joined,
    name: state.charter.name ?? "",
    flagsGrant,
    sanctionGrant: flagsGrant,
    reviewGrant: grant("manage_members"),
  };
}

/** In the Order, imposing and reviewing need `manage_order` (decisions 4 and 6). */
export function orderRightsOf(
  source: CircleSource,
  personas: readonly Hex[],
): ModerationRights[] {
  const state = source.order();
  const readers = source.readers(ORDER_SCOPE);
  return personas.flatMap((persona) => {
    const grant = (action: Parameters<typeof heldGrant>[3]) =>
      heldGrant(state, readers, persona, action);
    const flagsGrant = grant("handle_flags");
    const orderGrant = grant("manage_order");
    if (flagsGrant === null && orderGrant === null) return [];
    return [
      {
        scope: ORDER_SCOPE,
        name: "",
        persona,
        flagsGrant,
        sanctionGrant: orderGrant,
        reviewGrant: orderGrant,
      },
    ];
  });
}
