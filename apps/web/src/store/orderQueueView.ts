// The Order's queue (ADR-022, decision 9): Reports no Chapter covered, as a Warden of
// the Order holds them on this device. Nobody else is served them, so nobody else's
// device has any to show.
import { type Hex, ORDER_SCOPE } from "@gallants/protocol";
import { heldGrant } from "./chronicleRights.ts";
import { type CircleSource, reportsOf } from "./circleView.ts";
import type { OrderQueueView } from "./keepMessages.ts";

export function orderQueueView(
  source: CircleSource,
  personas: readonly Hex[],
): OrderQueueView {
  const state = source.order();
  const readers = source.readers(ORDER_SCOPE);
  for (const persona of personas) {
    const grant = heldGrant(state, readers, persona, "qualify_reports");
    if (grant !== null) {
      return { rights: { persona, grant }, reports: reportsOf(state) };
    }
  }
  return { rights: null, reports: [] };
}
