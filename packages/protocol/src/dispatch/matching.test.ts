// ADR-023, decisions 5 to 7 (REQ-085, REQ-086): each hard filter and each ranking
// signal. The timing of REQ-085 is in matchingSpeed.test.ts.
import { expect, test } from "vitest";
import {
  CALL,
  FAR,
  match,
  member,
  NEXT,
  NOW,
  summons,
} from "../testing/matchFixtures.ts";
import { LOAD_WINDOW_MS } from "./matchScore.ts";

const reasonsOf = (result: ReturnType<typeof match>) =>
  Object.fromEntries(
    result.excluded.map(({ entry, reasons }) => [entry.persona, reasons]),
  );
const order = (result: ReturnType<typeof match>) =>
  result.candidates.map((candidate) => candidate.entry.persona);

test("crafts: every craft the Call names, and for a sensitive Call a confirmed, named Gallant", () => {
  const roster = [
    member("both", { "craft:driving": "learning" }, { confirmed: ["nursing"] }),
    member("one"),
    member("squire", { "craft:driving": "expert" }, { isGallant: false }),
    member("masked", { "craft:driving": "expert" }, { visor: "masked" }),
  ];
  const ordinary = match(roster, { crafts: "nursing driving" });
  expect(order(ordinary).sort()).toEqual(["both", "masked", "squire"]);
  expect(reasonsOf(ordinary)).toEqual({ one: ["missing_craft"] });

  const sensitive = match(roster, {
    crafts: "nursing driving",
    sensitive: "yes",
  });
  expect(order(sensitive)).toEqual(["both"]);
  expect(reasonsOf(sensitive)).toEqual({
    one: ["missing_craft", "unconfirmed_craft"],
    squire: ["unconfirmed_craft", "not_a_gallant"],
    masked: ["unconfirmed_craft", "masked"],
  });
});

test("reach: the radius between cell centres, or the neighbours when none is given", () => {
  const roster = [
    member("same"),
    member("next", { area: NEXT }),
    member("far", { area: FAR }),
    member("travels", { area: FAR, radius: "25" }),
    member("nowhere", { area: "" }, { fields: { "craft:nursing": "expert" } }),
  ];
  const result = match(roster);
  expect(order(result)).toEqual(["same", "next", "travels"]);
  expect(result.candidates.map((c) => c.band)).toEqual([0, 1, 2]);
  expect(reasonsOf(result)).toEqual({
    far: ["out_of_reach"],
    nowhere: ["no_area"],
  });
  expect(order(match(roster, {}, { relax: ["out_of_reach"] }))).toContain(
    "far",
  );
});

test("availability: away excludes, a Call for now needs the switch or a part of today", () => {
  const roster = [
    member("on", { "availability:now": "2027-01-01T00:00:00.000Z" }),
    member("today", { "availability:fri": "evening" }),
    member("other-day", { "availability:mon": "morning" }),
    member("silent"),
    member("away", {
      "availability:now": "2027-01-01T00:00:00.000Z",
      "availability:away_until": "2027-01-20",
    }),
    member("back", { "availability:away_until": "2027-01-15" }),
  ];
  const result = match(roster);
  expect(order(result)).toEqual(["on", "today", "back", "silent"]);
  expect(reasonsOf(result)).toEqual({
    "other-day": ["unavailable"],
    away: ["away"],
  });
  // A Call for later asks only that the member is not away.
  expect(order(match(roster, { when: "by" }))).toContain("other-day");
  expect(order(match(roster, {}, { relax: ["unavailable"] }))).toContain(
    "other-day",
  );
});

test("ranking: level, language, load and reliability, each shown as a part", () => {
  const roster = [
    member("plain"),
    member("expert", { "craft:nursing": "expert" }),
    member("speaks", { languages: "pl uk" }),
    member("busy"),
    member("steady"),
    member("asked"),
  ];
  const result = match(
    roster,
    { language: "uk" },
    {
      summonses: [
        summons("busy", "accepted"),
        summons("busy", "confirmed"),
        summons("steady", "done", undefined, NOW - LOAD_WINDOW_MS - 1),
        summons("asked", "sent", CALL),
        summons("plain", "withdrawn", CALL),
      ],
    },
  );
  expect(order(result)).toEqual([
    "speaks",
    "steady",
    "expert",
    "plain",
    "busy",
  ]);
  expect(reasonsOf(result)).toEqual({ asked: ["already_summoned"] });
  const partsOf = (persona: string) =>
    result.candidates.find((c) => c.entry.persona === persona)?.parts;
  expect(partsOf("plain")).toEqual([
    { signal: "distance", points: 30 },
    { signal: "craft_level", points: 8 },
  ]);
  expect(partsOf("speaks")).toContainEqual({ signal: "language", points: 10 });
  expect(partsOf("busy")).toContainEqual({
    signal: "recent_load",
    points: -10,
  });
  expect(partsOf("steady")).toContainEqual({
    signal: "reliability",
    points: 10,
  });
  const scores = result.candidates.map((candidate) => candidate.score);
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
});
