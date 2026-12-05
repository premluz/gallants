import fc from "fast-check";
import { expect, test } from "vitest";
import { canonicalize } from "./canonical.ts";
import type { SignedEvent } from "./envelope.ts";
import { compareEvents } from "./order.ts";
import { withoutPayload } from "./redaction.ts";
import { reduceEvents } from "./reduce.ts";
import { EVENT } from "./schemas.ts";
import { eventSet, shuffled } from "./testing/arbitraries.ts";
import { DARA, ROOT } from "./testing/fixtures.ts";
import { SCENARIO_ENTITIES, scenarioEvents } from "./vectors/scenario.ts";

const PROPERTY_RUNS = 300;
const MIN_HITS = 20;

function stateOf(events: readonly SignedEvent[]): string {
  return canonicalize(reduceEvents(events, ROOT.publicKey));
}

const setAndOrder = eventSet.chain((events) =>
  fc.tuple(fc.constant(events), shuffled(events)),
);

test("TEST-003: every order of the same events reduces to the same state", () => {
  const seen = {
    authorizedGrants: 0,
    revokedGrants: 0,
    movedReports: 0,
    summonses: 0,
    removed: 0,
  };
  fc.assert(
    fc.property(setAndOrder, ([events, reordered]) => {
      expect(stateOf(reordered)).toBe(stateOf(events));
      const state = reduceEvents(events, ROOT.publicKey);
      const grants = Object.values(state.grants).filter((g) => g.authorized);
      const reports = Object.values(state.reports);
      seen.authorizedGrants += grants.length;
      seen.revokedGrants += grants.filter((g) => g.revoked).length;
      seen.movedReports += reports.filter(
        (r) => r.status !== "submitted",
      ).length;
      seen.summonses += Object.keys(state.summonses).length;
      seen.removed += reports.filter((r) => r.removed).length;
    }),
    { numRuns: PROPERTY_RUNS },
  );
  // Guards against a vacuous pass: the generated sets must reach every kind of rule.
  console.log("TEST-003 coverage", JSON.stringify(seen));
  for (const count of Object.values(seen))
    expect(count).toBeGreaterThan(MIN_HITS);
});

test("TEST-003: duplicates and already-redacted copies do not change the state", () => {
  fc.assert(
    fc.property(setAndOrder, ([events, reordered]) => {
      const redactedIds = new Set(
        events.flatMap((e) =>
          e.header.type === EVENT.redacted &&
          typeof e.payload?.target === "string"
            ? [e.payload.target]
            : [],
        ),
      );
      const stripped = events.map((e) =>
        redactedIds.has(e.id) && e.header.type !== EVENT.redacted
          ? withoutPayload(e)
          : e,
      );
      expect(stateOf([...reordered, ...events])).toBe(stateOf(events));
      expect(stateOf([...stripped, ...reordered])).toBe(stateOf(events));
    }),
    { numRuns: PROPERTY_RUNS },
  );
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
  ).toEqual(["marshal", "steward", "warden"]);
  expect(grants.find((g) => g.role === "warden" && g.authorized)?.revoked).toBe(
    true,
  );
  expect(Object.values(state.skipped).sort()).toEqual([
    "superseded",
    "superseded",
    "unauthorized",
    "unauthorized",
    "unauthorized",
    "unknown_type",
  ]);
});
