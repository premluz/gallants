// `GET /quests` (ADR-026, decision 9): what the persona may read across the Circles
// it may pull, ranked by the protocol's shared function, filters taken from the
// address (REQ-105). Unpublished proposals are the device's to show their organizers.
import {
  foundingKeyOf,
  type Hex,
  LISTING_KINDS,
  type Listing,
  type ListingKind,
  type ListingQuery,
  searchListings,
} from "@gallants/protocol";
import { HttpError, STATUS } from "./http-util.ts";
import type { Keep } from "./keep.ts";

export const QUEST_ROUTE = "GET /quests";

function numberOf(url: URL, name: string): number | undefined {
  const value = url.searchParams.get(name);
  if (value === null) return undefined;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new HttpError(STATUS.badRequest, `${name} is not a whole number`);
  }
  return parsed;
}

function kindOf(url: URL): ListingKind | undefined {
  const value = url.searchParams.get("kind");
  if (value === null) return undefined;
  const kind = LISTING_KINDS.find((known) => known === value);
  if (kind === undefined) {
    throw new HttpError(STATUS.badRequest, `no listing kind ${value}`);
  }
  return kind;
}

const PLACES: Readonly<Record<string, boolean>> = { yes: true, no: false };

function placesOf(url: URL): boolean | undefined {
  const value = url.searchParams.get("places");
  if (value === null) return undefined;
  const wanted = PLACES[value];
  if (wanted === undefined) {
    throw new HttpError(STATUS.badRequest, "places is yes or no");
  }
  return wanted;
}

/** Only the filters the address names. */
export function queryOf(url: URL): ListingQuery {
  const query: ListingQuery = {};
  const text = (name: string) => url.searchParams.get(name) ?? undefined;
  const [from, craft, scope, words] = ["from", "craft", "circle", "text"].map(
    text,
  );
  const [after, before] = [numberOf(url, "after"), numberOf(url, "before")];
  const kind = kindOf(url);
  const places = placesOf(url);
  if (from !== undefined) query.from = from;
  if (craft !== undefined) query.craft = craft;
  if (scope !== undefined) query.scope = scope;
  if (words !== undefined) query.text = words;
  if (after !== undefined) query.after = after;
  if (before !== undefined) query.before = before;
  if (kind !== undefined) query.kind = kind;
  if (places !== undefined) query.hasPlaces = places;
  return query;
}

/** Listings from every Circle the persona may pull, ranked once across them all. */
export async function searchQuests(
  keep: Keep,
  persona: Hex,
  query: ListingQuery,
): Promise<Listing[]> {
  const found: Listing[] = [];
  for (const scope of await keep.scopesFor(persona)) {
    if (foundingKeyOf(scope) === null) continue;
    const isMember = await keep.rules.isMember(scope, persona);
    found.push(...(await keep.rules.quests.listings(scope, persona, isMember)));
  }
  return searchListings(found, query);
}

export async function questRoute(
  keep: Keep,
  url: URL,
  persona: Hex,
): Promise<unknown> {
  return { listings: await searchQuests(keep, persona, queryOf(url)) };
}
