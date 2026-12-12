// REQ-072 on the device: the roster's filters and what a Steward is offered.
import { expect, test } from "vitest";
import type { CircleView, RosterView } from "../store/circleMessages.ts";
import {
  choicesOf,
  craftMarks,
  filterRoster,
  NO_FILTER,
  nameOf,
  stewardWork,
} from "./roster.ts";

const key = (n: number) => String(n).repeat(64);
const STEWARD = key(1);

function entry(
  n: number,
  fields: Record<string, string>,
  confirmed: string[] = [],
): RosterView {
  return {
    persona: key(n),
    visor: "named",
    isGallant: true,
    fields,
    confirmed,
    vouches: 0,
    deeds: 0,
  };
}

const ROSTER = [
  entry(
    2,
    {
      name: "Ines Marlowe",
      area: "gcwf4",
      "craft:nursing": "expert",
      "craft:driving": "capable",
      languages: "pl en",
    },
    ["nursing"],
  ),
  entry(3, { alias: "Wren", area: "gcwf1", "craft:driving": "learning" }),
  entry(4, {}),
];

test("a member is called by the card's name or alias, and by nothing before a card", () => {
  expect(ROSTER.map(nameOf)).toEqual(["Ines Marlowe", "Wren", null]);
});

test("filters by craft, language and area narrow together; none shows everyone", () => {
  const shown = (filter: Partial<typeof NO_FILTER>) =>
    filterRoster(ROSTER, { ...NO_FILTER, ...filter }).map(nameOf);
  expect(shown({})).toEqual(["Ines Marlowe", "Wren", null]);
  expect(shown({ craft: "driving" })).toEqual(["Ines Marlowe", "Wren"]);
  expect(shown({ craft: "driving", area: "gcwf1" })).toEqual(["Wren"]);
  expect(shown({ language: "en" })).toEqual(["Ines Marlowe"]);
  expect(shown({ language: "en", area: "gcwf1" })).toEqual([]);
  expect(choicesOf(ROSTER)).toEqual({
    crafts: ["driving", "nursing"],
    languages: ["en", "pl"],
    areas: ["gcwf1", "gcwf4"],
  });
});

test("a Steward is offered regulated crafts to confirm and only their own to withdraw", () => {
  const [ines] = ROSTER;
  if (ines === undefined) throw new Error("no first entry");
  const view: CircleView = {
    scope: `circle:${key(9)}`,
    foundingKey: key(9),
    kind: "chapter",
    charter: {},
    members: [],
    reports: [],
    calls: [],
    summonses: [],
    assists: [],
    lent: [],
    records: [],
    roster: ROSTER,
    grants: [
      {
        id: key(5),
        entity: "5".repeat(32),
        grantee: STEWARD,
        role: "steward",
        isHeld: true,
      },
    ],
    confirmations: [
      { id: key(6), member: ines.persona, craft: "nursing", by: STEWARD },
      { id: key(7), member: ines.persona, craft: "nursing", by: key(8) },
    ],
  };
  const isRegulated = (craft: string) => craft !== "cooking";
  expect(craftMarks(ines).map((mark) => mark.isConfirmed)).toEqual([
    true,
    false,
  ]);
  expect(stewardWork(view, STEWARD, ines, isRegulated)).toEqual({
    confirm: ["driving"],
    withdraw: [view.confirmations[0]],
  });
  expect(stewardWork(view, key(2), ines, isRegulated)).toEqual({
    confirm: [],
    withdraw: [],
  });
});
