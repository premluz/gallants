import { expect, test } from "vitest";
import {
  type Comparable,
  DUPLICATE_WINDOW_MS,
  reportDuplicates,
} from "./duplicates.ts";

const HOUR = 60 * 60 * 1000;
const BASE = {
  craft: "shopping",
  cell: "u3h4g",
  contact: "0 700 900-123",
  description: "A weekly shop for an invented neighbour",
};

function report(
  entity: string,
  hours: number,
  fields: Partial<typeof BASE> = {},
  status = "submitted",
): Comparable {
  return {
    entity,
    status,
    written: hours * HOUR,
    fields: { ...BASE, ...fields },
  };
}

const different = {
  craft: "driving",
  cell: "u3h5b",
  contact: "An invented caretaker",
  description: "A lift to the clinic on Tuesday morning",
};

test("the same contact however it was typed", () => {
  const found = reportDuplicates([
    report("b", 2, { ...different, contact: "0700 900 123" }),
    report("a", 1),
  ]);
  expect(found).toEqual([{ pair: ["a", "b"], reasons: ["contact"] }]);
});

test("the same cell and craft, or half the words of the shorter description", () => {
  const place = report("b", 1, {
    ...different,
    cell: "u3h4g",
    craft: "shopping",
  });
  const words = report("c", 2, {
    ...different,
    contact: "An invented nephew",
    description: "Weekly shop, invented neighbour",
  });
  expect(reportDuplicates([report("a", 0), place, words])).toEqual([
    { pair: ["a", "b"], reasons: ["place_and_craft"] },
    { pair: ["a", "c"], reasons: ["description"] },
  ]);
});

test("a few shared words in a longer description are not enough", () => {
  const other = report("b", 1, {
    ...different,
    description: "A weekly lift to the clinic for someone else entirely",
  });
  expect(reportDuplicates([report("a", 0), other])).toEqual([]);
  const short = report("c", 1, { ...different, description: "A shop" });
  expect(reportDuplicates([report("a", 0), short])).toEqual([]);
});

test("only inside the window, and only among undecided Reports", () => {
  const windowHours = DUPLICATE_WINDOW_MS / HOUR;
  expect(
    reportDuplicates([report("a", 0), report("b", windowHours)]),
  ).toHaveLength(1);
  expect(
    reportDuplicates([report("a", 0), report("b", windowHours + 1)]),
  ).toEqual([]);
  for (const status of ["qualified", "merged", "withdrawn", "rejected"]) {
    expect(
      reportDuplicates([report("a", 0), report("b", 1, {}, status)]),
      status,
    ).toEqual([]);
  }
  expect(
    reportDuplicates([
      report("a", 0, {}, "in_review"),
      report("b", 1, {}, "needs_info"),
    ]),
  ).toHaveLength(1);
});

test("every reason that holds is named, each pair once", () => {
  expect(
    reportDuplicates([report("a", 0), report("b", 1), report("c", 2)]),
  ).toEqual(
    ["a|b", "a|c", "b|c"].map((pair) => ({
      pair: pair.split("|"),
      reasons: ["contact", "place_and_craft", "description"],
    })),
  );
});
