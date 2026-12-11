// The device's Quest search (ADR-026, decision 9): only what the Keep would list, ranked
// by the protocol's shared function, so offline results come in the Keep's order.
import { type ListingQuery, searchListings } from "@gallants/protocol";
import type { QuestItem } from "../store/questMessages.ts";

const isListed = (item: QuestItem) =>
  item.published && item.outcome === null && !item.cancelled;

export function searchHeld(
  items: readonly QuestItem[],
  query: ListingQuery,
): QuestItem[] {
  return searchListings(items.filter(isListed), query);
}

/** What waits for a Steward, shown to its organizers and Stewards only. */
export function awaitingPublication(items: readonly QuestItem[]): QuestItem[] {
  return items.filter((item) => !item.published);
}
