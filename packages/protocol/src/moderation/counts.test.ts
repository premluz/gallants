// REQ-132 (ADR-028, decision 14): a count below five is never shown.
import { expect, test } from "vitest";
import { match, member } from "../testing/matchFixtures.ts";
import { shownCount } from "./counts.ts";
import { sanctionedAt } from "./state.ts";

test("counts below five read as fewer than 5; others as they are", () => {
  expect([0, 1, 4].map(shownCount)).toEqual([
    "fewer_than_5",
    "fewer_than_5",
    "fewer_than_5",
  ]);
  expect([5, 12].map(shownCount)).toEqual([5, 12]);
  expect(() => shownCount(-1)).toThrow(RangeError);
  expect(() => shownCount(2.5)).toThrow(RangeError);
});

test("matching leaves out members a sanction holds, and says why", () => {
  const sanction = {
    scope: "circle",
    entity: "e",
    member: "held",
    kind: "suspension" as const,
    until: 2,
    reason: "Invented",
    flags: [],
    by: "warden",
    created_at: 0,
    appeal: null,
    review: null,
  };
  const moderation = { flags: {}, removals: {}, sanctions: { s: sanction } };
  expect([...sanctionedAt(moderation, 1)]).toEqual(["held"]);
  expect([...sanctionedAt(moderation, 2)]).toEqual([]);
  const lifted = {
    ...sanction,
    review: { event: "r", by: "s", upheld: false, reason: "", created_at: 1 },
  };
  expect([
    ...sanctionedAt({ ...moderation, sanctions: { s: lifted } }, 1),
  ]).toEqual([]);

  const result = match(
    [member("held"), member("free")],
    {},
    {
      sanctioned: sanctionedAt(moderation, 1),
    },
  );
  expect(result.excluded.map((e) => [e.entry.persona, e.reasons])).toEqual([
    ["held", ["sanctioned"]],
  ]);
});
