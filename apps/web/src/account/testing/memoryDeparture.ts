// What the store worker's `ownPayloads` answers, from a plain list of events: the fake
// store keeps redacted events whole, so the redactions are honored here.
import {
  type Hex,
  honorRedactions,
  leavesWithAccount,
  type SignedEvent,
} from "@gallants/protocol";
import type { OwnPayload } from "@gallants/store";

export function unredacted(
  events: readonly SignedEvent[],
  author: Hex,
): OwnPayload[] {
  return honorRedactions(events)
    .filter(
      ({ header, payload }) =>
        header.author === author &&
        leavesWithAccount(header.type) &&
        payload !== null,
    )
    .map(({ id, header }) => ({ scope: header.scope, id }));
}
