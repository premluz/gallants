// ADR-026, decision 9: filters, then distance band, then start, then entity id.
import { expect, test } from "vitest";
import { neighborCells } from "../geo/geohash.ts";
import { type Listing, searchListings } from "./rank.ts";

const HOME = "u33dc";
const NEAR = neighborCells(HOME)[0] ?? HOME;
const FAR = "gcpvj";

function listing(entity: string, overrides: Partial<Listing> = {}): Listing {
  return {
    entity,
    kind: "quest",
    scope: "circle:invented",
    title: "Invented work",
    description: "On an invented green",
    crafts: ["carpentry"],
    cell: HOME,
    starts: null,
    hasPlaces: true,
    ...overrides,
  };
}

const entities = (found: readonly Listing[]) =>
  found.map((item) => item.entity);

test("orders by distance band, then start, then entity id", () => {
  const all = [
    listing("e", { cell: FAR, starts: 1 }),
    listing("d", { cell: NEAR, starts: 5 }),
    listing("c", { starts: null }),
    listing("b", { starts: 9 }),
    listing("a", { starts: 9 }),
  ];
  expect(entities(searchListings(all, { from: HOME }))).toEqual([
    "a",
    "b",
    "c",
    "d",
    "e",
  ]);
});

test("filters by dates, craft, Circle, kind, places and text", () => {
  const all = [
    listing("a", { starts: 10, crafts: ["nursing"] }),
    listing("b", { starts: 20, kind: "muster", hasPlaces: false }),
    listing("c", { starts: 30, scope: "circle:other", title: "Harvest" }),
    listing("d"),
  ];
  expect(entities(searchListings(all, { after: 15, before: 25 }))).toEqual([
    "b",
  ]);
  expect(entities(searchListings(all, { craft: "nursing" }))).toEqual(["a"]);
  expect(entities(searchListings(all, { scope: "circle:other" }))).toEqual([
    "c",
  ]);
  expect(entities(searchListings(all, { kind: "muster" }))).toEqual(["b"]);
  expect(entities(searchListings(all, { hasPlaces: true }))).toEqual([
    "a",
    "c",
    "d",
  ]);
  expect(entities(searchListings(all, { text: "harv" }))).toEqual(["c"]);
});
