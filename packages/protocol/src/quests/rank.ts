// Searching Quests and Musters (ADR-026, decision 9): one pure function for the
// device's local search and the Keep's `GET /quests`. Filtered, then ordered by distance
// band between cells, then by start, then by entity id. No precise point enters.
import { bandBetween } from "../geo/distance.ts";
import { NO_CAPACITY } from "./forms.ts";
import type { MusterState, QuestState, QuestsState } from "./state.ts";

export const LISTING_KINDS = ["quest", "muster"] as const;
export type ListingKind = (typeof LISTING_KINDS)[number];

export type Listing = {
  entity: string;
  kind: ListingKind;
  /** The Circle's scope. */
  scope: string;
  title: string;
  description: string;
  crafts: string[];
  cell: string;
  starts: number | null;
  hasPlaces: boolean;
};

/** Every filter is optional; `from` is the searcher's coarse cell. */
export type ListingQuery = {
  from?: string;
  after?: number;
  before?: number;
  craft?: string;
  scope?: string;
  kind?: ListingKind;
  hasPlaces?: boolean;
  text?: string;
};

/** One item as search sees it, published or not. */
export function listingOf(
  scope: string,
  entity: string,
  kind: ListingKind,
  item: QuestState | MusterState,
): Listing {
  const { title, description, crafts, cell, starts, capacity } = item.fields;
  const hasPlaces = capacity === NO_CAPACITY || item.places.length < capacity;
  return {
    entity,
    kind,
    scope,
    title,
    description,
    crafts,
    cell,
    starts,
    hasPlaces,
  };
}

/** What a scope offers to search: published, and not closed or cancelled. */
export function listingsOf(scope: string, state: QuestsState): Listing[] {
  const quests = Object.entries(state.quests)
    .filter(([, quest]) => quest.published && quest.closed === null)
    .map(([entity, quest]) => listingOf(scope, entity, "quest", quest));
  const musters = Object.entries(state.musters)
    .filter(([, muster]) => muster.published && !muster.cancelled)
    .map(([entity, muster]) => listingOf(scope, entity, "muster", muster));
  return [...quests, ...musters];
}

function inDates(listing: Listing, query: ListingQuery): boolean {
  if (query.after === undefined && query.before === undefined) return true;
  const { starts } = listing;
  if (starts === null) return false;
  return (
    (query.after === undefined || starts >= query.after) &&
    (query.before === undefined || starts <= query.before)
  );
}

function hasText(listing: Listing, text: string | undefined): boolean {
  if (text === undefined) return true;
  const wanted = text.toLowerCase();
  return [listing.title, listing.description].some((field) =>
    field.toLowerCase().includes(wanted),
  );
}

function matches(listing: Listing, query: ListingQuery): boolean {
  return (
    inDates(listing, query) &&
    (query.craft === undefined || listing.crafts.includes(query.craft)) &&
    (query.scope === undefined || listing.scope === query.scope) &&
    (query.kind === undefined || listing.kind === query.kind) &&
    (query.hasPlaces === undefined || listing.hasPlaces === query.hasPlaces) &&
    hasText(listing, query.text)
  );
}

// Without a start, a listing comes after those with one.
const LAST = Number.POSITIVE_INFINITY;

function order<T extends number | string>(a: T, b: T): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function compareBy(from: string | undefined) {
  const band = (listing: Listing) =>
    from === undefined ? 0 : bandBetween(from, listing.cell);
  return (a: Listing, b: Listing): number =>
    order(band(a), band(b)) ||
    order(a.starts ?? LAST, b.starts ?? LAST) ||
    order(a.entity, b.entity);
}

/** Generic, so a device ranks its own fuller items by the same rule. */
export function searchListings<T extends Listing>(
  listings: readonly T[],
  query: ListingQuery,
): T[] {
  return listings
    .filter((listing) => matches(listing, query))
    .sort(compareBy(query.from));
}
