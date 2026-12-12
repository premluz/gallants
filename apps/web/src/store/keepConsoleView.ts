// What a holder of `manage_order` sees of the Order on this device (ADR-028, decision
// 13): the grant to cite, the Circles recognized and the skill list, read offline as
// last synced, with what still waits for the Keep (decision 15).
import { type Hex, ORDER_SCOPE } from "@gallants/protocol";
import { heldGrant } from "./chronicleRights.ts";
import type { CircleSource } from "./circleView.ts";
import type {
  KeepConsoleView,
  OrderRights,
  Recognized,
} from "./keepMessages.ts";

function orderRights(
  source: CircleSource,
  personas: readonly Hex[],
): OrderRights | null {
  const state = source.order();
  const readers = source.readers(ORDER_SCOPE);
  for (const persona of personas) {
    const grant = heldGrant(state, readers, persona, "manage_order");
    if (grant !== null) return { persona, grant };
  }
  return null;
}

export function keepConsoleView(
  source: CircleSource,
  personas: readonly Hex[],
  waiting: number,
): KeepConsoleView {
  const rights = orderRights(source, personas);
  if (rights === null) {
    return { rights, recognized: [], skills: {}, waiting };
  }
  const order = source.order();
  const recognized: Recognized[] = Object.entries(order.circles)
    .map(([foundingKey, { kind }]) => ({ foundingKey, kind }))
    .sort((a, b) => a.foundingKey.localeCompare(b.foundingKey));
  return { rights, recognized, skills: order.skills, waiting };
}
