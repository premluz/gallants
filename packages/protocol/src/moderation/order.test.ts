// ADR-028 with REQ-023: flags, removals, sanctions, an appeal and its review reduce to
// the same state whatever order they arrive in.
import fc from "fast-check";
import { expect, test } from "vitest";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import { reduceEvents } from "../reduce.ts";
import { shuffled } from "../testing/arbitraries.ts";
import { published } from "../testing/chronicleEvents.ts";
import { charter, joinAs, stewardStep } from "../testing/circleEvents.ts";
import {
  ALDA,
  BRAN,
  CATO,
  EDDA,
  makeEvent,
  ROOT,
} from "../testing/fixtures.ts";
import {
  appeal,
  flag,
  MODERATION_LOG,
  removal,
  review,
  SECOND_STEWARD,
  sanction,
} from "../testing/moderationEvents.ts";
import { gallantGrant, STEWARD } from "../testing/questEvents.ts";

const post = published(BRAN, 3, "member", { auth: gallantGrant(BRAN) });
const raised = flag(CATO, post.id, 4);
const suspended = sanction(
  BRAN,
  "suspension",
  5,
  { until: 1_000 },
  {
    auth: STEWARD,
  },
  ALDA,
);
const expelled = sanction(CATO, "expulsion", 5);
const held = makeEvent({
  type: EVENT.postPublished,
  by: BRAN,
  entity: "77".repeat(16),
  lamport: 6,
  createdAt: 10,
  auth: gallantGrant(BRAN),
  fields: { kind: "member", body: "Invented", media: [] },
});
const scenario: readonly SignedEvent[] = [
  ...MODERATION_LOG,
  charter(ROOT, { join: "open" }, 1),
  post,
  raised,
  removal(post, 6, undefined, undefined, [raised]),
  suspended,
  held,
  appeal(BRAN, suspended, 7),
  appeal(BRAN, suspended, 7),
  review(EDDA, SECOND_STEWARD, suspended, 8, false),
  review(ALDA, STEWARD, suspended, 8, true),
  expelled,
  joinAs(CATO, "named", 6),
  stewardStep(EVENT.membershipAdmitted, ALDA, CATO, 7, STEWARD),
];

test("moderation state is independent of arrival order", () => {
  const expected = reduceEvents(scenario, ROOT.publicKey);
  expect(Object.keys(expected.moderation.sanctions)).toHaveLength(2);
  fc.assert(
    fc.property(shuffled(scenario), (events) => {
      expect(reduceEvents(events, ROOT.publicKey)).toEqual(expected);
    }),
    { numRuns: 60 },
  );
});
