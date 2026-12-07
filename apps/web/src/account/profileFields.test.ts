import { expect, test } from "vitest";
import {
  ALIAS_MAX_LENGTH,
  aliasProblem,
  changedFields,
  registrationFields,
  summarize,
} from "./profileFields.ts";

const INPUT = {
  alias: "  Wren of Larkmere ",
  craft: "carpentry",
  level: "capable",
  cell: "gcwf1",
} as const;

test("registration answers become one text field each and read back", () => {
  const fields = registrationFields("masked", INPUT);
  expect(fields).toEqual({
    alias: "Wren of Larkmere",
    area: "gcwf1",
    "craft:carpentry": "capable",
  });
  expect(summarize("masked", fields)).toEqual({
    alias: "Wren of Larkmere",
    cell: "gcwf1",
    crafts: [{ craft: "carpentry", level: "capable" }],
  });
});

test("an empty or overlong alias is named as the problem", () => {
  expect(aliasProblem("   ")).toBe("empty");
  expect(aliasProblem("a".repeat(ALIAS_MAX_LENGTH + 1))).toBe("too_long");
  expect(aliasProblem("a".repeat(ALIAS_MAX_LENGTH))).toBeNull();
  expect(() => registrationFields("masked", { ...INPUT, alias: "" })).toThrow(
    /empty/,
  );
});

test("a missing craft or area is refused", () => {
  expect(() => registrationFields("masked", { ...INPUT, craft: "" })).toThrow(
    /required/,
  );
  expect(() => registrationFields("masked", { ...INPUT, cell: "" })).toThrow(
    /required/,
  );
});

test("a stored profile without an alias fails loudly", () => {
  expect(() => summarize("masked", { area: "gcwf1" })).toThrow(/no alias/);
});

test("a craft with an unknown level is left out", () => {
  const summary = summarize("masked", {
    alias: "Wren",
    "craft:driving": "legendary",
  });
  expect(summary.crafts).toEqual([]);
});

const CURRENT = {
  alias: "Wren of Larkmere",
  cell: "gcwf1",
  crafts: [
    { craft: "carpentry", level: "capable" },
    { craft: "driving", level: "learning" },
  ],
} as const;

test("an edit writes only what changed, and a craft given up becomes an empty level", () => {
  const fields = changedFields("masked", CURRENT, {
    alias: "Wren of Larkmere",
    cell: "gcwf4",
    crafts: [
      { craft: "carpentry", level: "expert" },
      { craft: "first-aid", level: "capable" },
    ],
  });
  expect(fields).toEqual({
    area: "gcwf4",
    "craft:carpentry": "expert",
    "craft:first-aid": "capable",
    "craft:driving": "",
  });
  const merged = summarize("masked", {
    alias: "Wren of Larkmere",
    area: "gcwf1",
    "craft:carpentry": "capable",
    "craft:driving": "learning",
    ...fields,
  });
  expect(merged.crafts).toEqual([
    { craft: "carpentry", level: "expert" },
    { craft: "first-aid", level: "capable" },
  ]);
});

test("an edit that changes nothing writes nothing, and one without crafts is refused", () => {
  expect(changedFields("masked", CURRENT, CURRENT)).toEqual({});
  expect(() =>
    changedFields("masked", CURRENT, { ...CURRENT, crafts: [] }),
  ).toThrow(/at least one craft/);
});

test("the named persona's name travels as its own field and reads back only there", () => {
  const fields = registrationFields("named", {
    ...INPUT,
    alias: "Ines Marlowe",
  });
  expect(fields).toEqual({
    name: "Ines Marlowe",
    area: "gcwf1",
    "craft:carpentry": "capable",
  });
  expect(summarize("named", fields).alias).toBe("Ines Marlowe");
  expect(() => summarize("masked", fields)).toThrow(/no alias/);
  expect(
    changedFields("named", summarize("named", fields), {
      alias: "Ines R. Marlowe",
      cell: "gcwf1",
      crafts: [{ craft: "carpentry", level: "capable" }],
    }),
  ).toEqual({ name: "Ines R. Marlowe" });
});
