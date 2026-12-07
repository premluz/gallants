import { expect, test } from "vitest";
import {
  BUNDLED_CRAFT_LIST,
  craftLabel,
  craftListOf,
  craftOf,
  pickableByGroup,
} from "./craftList.ts";

const fields = (values: Record<string, string>) => ({ fields: values });

test("without the Order's entries the list is the copy bundled with the build", () => {
  expect(craftLabel(BUNDLED_CRAFT_LIST, "carpentry")).toBe("Carpentry");
  expect(craftOf(BUNDLED_CRAFT_LIST, "nursing")?.isRegulated).toBe(true);
  expect(craftOf(BUNDLED_CRAFT_LIST, "carpentry")?.isRegulated).toBe(false);
  const sections = pickableByGroup(BUNDLED_CRAFT_LIST, ["carpentry"]);
  const repair = sections.find(({ group }) => group.id === "repair");
  expect(repair?.group.label).toBe("Repair");
  expect(repair?.crafts.map((craft) => craft.id)).toEqual(["plumbing"]);
});

test("the Order's entries add crafts and groups and override bundled fields", () => {
  const list = craftListOf({
    animals: fields({ label: "Animals" }),
    "dog-walking": fields({ label: "Dog walking", group: "animals" }),
    carpentry: fields({ label: "Joinery" }),
    "first-aid": fields({ regulated: "yes" }),
  });
  expect(craftLabel(list, "dog-walking")).toBe("Dog walking");
  expect(list.groups.map((group) => group.id)).toContain("animals");
  // Only the label changed: the bundled group stays.
  expect(craftOf(list, "carpentry")).toMatchObject({
    label: "Joinery",
    group: "repair",
  });
  expect(craftOf(list, "first-aid")?.isRegulated).toBe(true);
});

test("a retired craft is not offered but keeps its name", () => {
  const list = craftListOf({ moving: fields({ retired: "yes" }) });
  const offered = pickableByGroup(list, []).flatMap(({ crafts }) => crafts);
  expect(offered.map((craft) => craft.id)).not.toContain("moving");
  expect(craftLabel(list, "moving")).toBe("Moving");
});

test("a craft under a group nobody named is still offered; an unknown craft keeps its key", () => {
  const list = craftListOf({
    foraging: fields({ label: "Foraging", group: "outdoors" }),
  });
  const stray = pickableByGroup(list, []).find(
    ({ group }) => group.id === "outdoors",
  );
  expect(stray?.crafts.map((craft) => craft.label)).toEqual(["Foraging"]);
  expect(craftLabel(list, "never-listed")).toBe("never-listed");
});
