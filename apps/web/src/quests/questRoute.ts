// Quest filters kept in the address (REQ-105): `#quests?kind=muster&craft=…`. The keys
// are those the Keep's `GET /quests` reads, so a search of the Keep sends the same
// address; `view` picks the grid or the list. Values the screen cannot apply are
// dropped when it writes the address back, so the address shows what applies.
import {
  LISTING_KINDS,
  type ListingKind,
  type ListingQuery,
} from "@gallants/protocol";

export const QUEST_ROUTE = "#quests";
export const QUEST_LAYOUTS = ["grid", "list"] as const;
export type QuestLayout = (typeof QUEST_LAYOUTS)[number];

export type QuestFilters = {
  kind: ListingKind | null;
  craft: string | null;
  circle: string | null;
  /** Only those with a place free. */
  hasPlaces: boolean;
  text: string;
  layout: QuestLayout;
};

export const NO_FILTERS: QuestFilters = {
  kind: null,
  craft: null,
  circle: null,
  hasPlaces: false,
  text: "",
  layout: "grid",
};

export function isQuestRoute(hash: string): boolean {
  return hash === QUEST_ROUTE || hash.startsWith(`${QUEST_ROUTE}?`);
}

export function filtersOf(hash: string): QuestFilters {
  if (!isQuestRoute(hash)) return NO_FILTERS;
  const params = new URLSearchParams(hash.slice(QUEST_ROUTE.length + 1));
  const kind = LISTING_KINDS.find((known) => known === params.get("kind"));
  const layout = QUEST_LAYOUTS.find((known) => known === params.get("view"));
  return {
    kind: kind ?? null,
    craft: params.get("craft"),
    circle: params.get("circle"),
    hasPlaces: params.get("places") === "yes",
    text: params.get("text") ?? "",
    layout: layout ?? NO_FILTERS.layout,
  };
}

/** The filters as the Keep reads them, measured from `from`, the searcher's cell. */
export function paramsOf(filters: QuestFilters, from: string | null) {
  const params = new URLSearchParams();
  if (from !== null) params.set("from", from);
  if (filters.kind !== null) params.set("kind", filters.kind);
  if (filters.craft !== null) params.set("craft", filters.craft);
  if (filters.circle !== null) params.set("circle", filters.circle);
  if (filters.hasPlaces) params.set("places", "yes");
  if (filters.text.trim() !== "") params.set("text", filters.text.trim());
  return params;
}

export function hashOf(filters: QuestFilters): string {
  const params = paramsOf(filters, null);
  if (filters.layout !== NO_FILTERS.layout) params.set("view", filters.layout);
  const query = params.toString();
  return query === "" ? QUEST_ROUTE : `${QUEST_ROUTE}?${query}`;
}

/** The same filters for the device's own search. */
export function queryOf(
  filters: QuestFilters,
  from: string | null,
): ListingQuery {
  const query: ListingQuery = {};
  if (from !== null) query.from = from;
  if (filters.kind !== null) query.kind = filters.kind;
  if (filters.craft !== null) query.craft = filters.craft;
  if (filters.circle !== null) query.scope = filters.circle;
  if (filters.hasPlaces) query.hasPlaces = true;
  if (filters.text.trim() !== "") query.text = filters.text.trim();
  return query;
}
