import fc from "fast-check";
import { canonicalize } from "../canonical.ts";
import type { SignedEvent } from "../envelope.ts";
import { withoutPayload } from "../redaction.ts";
import { reduceEvents } from "../reduce.ts";
import { EVENT } from "../schemas.ts";
import { eventSet, shuffled } from "./arbitraries.ts";
import { ROOT } from "./fixtures.ts";
import { ensure } from "./properties-signing.ts";

/** TEST-003 as plain functions, shared by Vitest and the phone page (DOC-016). */
const PROPERTY_RUNS = 300;
const MIN_HITS = 20;

function stateOf(events: readonly SignedEvent[]): string {
  return canonicalize(reduceEvents(events, ROOT.publicKey));
}

const setAndOrder = eventSet.chain((events) =>
  fc.tuple(fc.constant(events), shuffled(events)),
);

/**
 * TEST-003: every order of the same events reduces to the same state. Returns how
 * often each kind of rule was reached, which guards against a vacuous pass.
 */
export function orderDoesNotMatter(): Record<string, number> {
  const seen = {
    authorizedGrants: 0,
    revokedGrants: 0,
    movedReports: 0,
    withdrawnReports: 0,
    assessedReports: 0,
    calls: 0,
    summonses: 0,
    placesTaken: 0,
    deeds: 0,
    closedCalls: 0,
    cards: 0,
    removed: 0,
    skills: 0,
    members: 0,
    vouched: 0,
    circles: 0,
    posts: 0,
    comments: 0,
    reactions: 0,
  };
  fc.assert(
    fc.property(setAndOrder, ([events, reordered]) => {
      ensure(
        stateOf(reordered) === stateOf(events),
        "a reordering changed the state",
      );
      const state = reduceEvents(events, ROOT.publicKey);
      const grants = Object.values(state.grants).filter((g) => g.authorized);
      const reports = Object.values(state.reports);
      seen.authorizedGrants += grants.length;
      seen.revokedGrants += grants.filter((g) => g.revoked).length;
      seen.movedReports += reports.filter(
        (r) => r.status !== "submitted",
      ).length;
      seen.withdrawnReports += reports.filter(
        (r) => r.status === "withdrawn",
      ).length;
      seen.assessedReports += Object.values(state.reportRecords).filter(
        (record) => record.steps.some((step) => step.changes !== null),
      ).length;
      seen.calls += Object.keys(state.calls).length;
      seen.summonses += Object.keys(state.summonses).length;
      const calls = Object.values(state.calls);
      seen.placesTaken += calls.filter((call) => call.taken > 0).length;
      seen.deeds += Object.keys(state.deeds).length;
      seen.closedCalls += calls.filter((c) => c.status === "closed").length;
      seen.cards += Object.keys(state.cards).length;
      seen.removed += reports.filter((r) => r.removed).length;
      seen.skills += Object.keys(state.skills).length;
      seen.members += Object.values(state.memberships).filter(
        (m) => m.status === "member",
      ).length;
      seen.vouched += Object.keys(state.vouches).length;
      seen.circles += Object.keys(state.circles).length;
      seen.posts += Object.keys(state.chronicle.posts).length;
      seen.comments += Object.keys(state.chronicle.comments).length;
      seen.reactions += Object.keys(state.chronicle.reactions).length;
    }),
    { numRuns: PROPERTY_RUNS },
  );
  for (const [rule, count] of Object.entries(seen)) {
    ensure(count > MIN_HITS, `only ${count} cases reached ${rule}`);
  }
  return seen;
}

/** TEST-003: duplicates and already-redacted copies do not change the state. */
export function copiesDoNotMatter(): number {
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
      const expected = stateOf(events);
      ensure(
        stateOf([...reordered, ...events]) === expected,
        "duplicates changed the state",
      );
      ensure(
        stateOf([...stripped, ...reordered]) === expected,
        "redacted copies changed the state",
      );
    }),
    { numRuns: PROPERTY_RUNS },
  );
  return PROPERTY_RUNS;
}
