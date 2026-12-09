import { expect, test } from "vitest";
import { compareEvents } from "./order.ts";
import { reduceEvents } from "./reduce.ts";
import { EVENT } from "./schemas.ts";
import { ALDA, BRAN, CATO, DARA, EDDA, ROOT } from "./testing/fixtures.ts";
import {
  copiesDoNotMatter,
  orderDoesNotMatter,
} from "./testing/properties-order.ts";
import { SCENARIO_ENTITIES, scenarioEvents } from "./vectors/scenario.ts";

test("TEST-003: every order of the same events reduces to the same state", () => {
  console.log("TEST-003 coverage", JSON.stringify(orderDoesNotMatter()));
});

test("TEST-003: duplicates and already-redacted copies do not change the state", () => {
  copiesDoNotMatter();
});

test("the reference scenario reduces to the state the rules describe", () => {
  const events = scenarioEvents();
  const state = reduceEvents(events, ROOT.publicKey);
  const { REPORT, ERASED_REPORT, LATE_REPORT, SUMMONS } = SCENARIO_ENTITIES;

  const decisions = events
    .filter((e) => e.header.entity === REPORT && e.header.lamport === 4)
    .sort(compareEvents);
  const [winner, loser] = decisions;
  expect(winner).toBeDefined();
  expect(state.reports[REPORT]?.status).toBe(
    winner?.header.type === EVENT.reportQualified ? "qualified" : "rejected",
  );
  expect(state.skipped[loser?.id ?? ""]).toBe("superseded");

  expect(state.reports[ERASED_REPORT]).toMatchObject({
    status: "submitted",
    removed: true,
  });
  expect(state.reports[LATE_REPORT]?.status).toBe("submitted");
  expect(state.summonses[SUMMONS]?.subject).toBe(DARA.publicKey);
  expect(state.skills).toEqual({
    nursing: { fields: { label: "Nursing", regulated: "yes" } },
  });
  expect(["accepted", "declined"]).toContain(state.summonses[SUMMONS]?.status);
  expect(state.profiles[DARA.publicKey]).toEqual({
    fields: { alias: "Dara", area: "north" },
    removed: false,
  });

  const grants = Object.values(state.grants);
  expect(
    grants
      .filter((g) => g.authorized)
      .map((g) => g.role)
      .sort(),
  ).toEqual([
    ...Array<string>(5).fill("gallant"),
    "marshal",
    "seneschal",
    "steward",
    "warden",
  ]);
  // Dara's Gallant grant is authorized but has one vouch, so it does not stand.
  const gallants = grants.filter((g) => g.role === "gallant" && g.stands);
  expect(gallants.map((g) => g.grantee).sort()).toEqual(
    [ALDA, BRAN, CATO, EDDA].map((p) => p.publicKey).sort(),
  );
  expect(grants.find((g) => g.role === "warden" && g.authorized)?.revoked).toBe(
    true,
  );
  expect(Object.values(state.skipped).sort()).toEqual([
    "superseded",
    "superseded",
    "unauthorized",
    "unauthorized",
    "unauthorized",
    // The member's entry in the Order's skill list.
    "unauthorized",
    // The Warden grant by someone who may not grant (REQ-120).
    "unauthorized",
    "unknown_type",
  ]);
  expect(state.circles).toEqual({ [ROOT.publicKey]: { kind: "chapter" } });
  expect(state.charter).toEqual({
    name: "Chapter of the Mill",
    join: "request",
  });
  expect(state.memberships[EDDA.publicKey]).toMatchObject({
    status: "member",
    visor: "masked",
    invited: false,
  });
  expect(state.memberships[ALDA.publicKey]?.status).toBe("requested");
  expect(state.vouches[EDDA.publicKey]).toEqual(
    [BRAN, CATO].map((p) => p.publicKey).sort(),
  );
});
