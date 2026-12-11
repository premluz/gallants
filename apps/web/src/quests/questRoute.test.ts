// REQ-105: the filters live in the address and read back as they were written; the
// Keep is asked with the same keys.
import { expect, test } from "vitest";
import {
  filtersOf,
  hashOf,
  NO_FILTERS,
  paramsOf,
  QUEST_ROUTE,
  queryOf,
} from "./questRoute.ts";

const FILTERS = {
  kind: "muster",
  craft: "carpentry",
  circle: "circle:invented",
  hasPlaces: true,
  text: "fence",
  layout: "list",
} as const;

test("the filters round-trip through the address", () => {
  expect(filtersOf(hashOf(FILTERS))).toEqual(FILTERS);
  expect(hashOf(NO_FILTERS)).toBe(QUEST_ROUTE);
  expect(filtersOf(QUEST_ROUTE)).toEqual(NO_FILTERS);
  expect(filtersOf("#report")).toEqual(NO_FILTERS);
});

test("what cannot apply is dropped, and the Keep and the device read the same", () => {
  expect(filtersOf(`${QUEST_ROUTE}?kind=feast&view=map`)).toEqual(NO_FILTERS);
  expect(Object.fromEntries(paramsOf(FILTERS, "u33dc"))).toEqual({
    from: "u33dc",
    kind: "muster",
    craft: "carpentry",
    circle: "circle:invented",
    places: "yes",
    text: "fence",
  });
  expect(queryOf(FILTERS, "u33dc")).toEqual({
    from: "u33dc",
    kind: "muster",
    craft: "carpentry",
    scope: "circle:invented",
    hasPlaces: true,
    text: "fence",
  });
});
