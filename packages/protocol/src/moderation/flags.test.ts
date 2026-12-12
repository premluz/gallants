// ADR-028, decisions 1 to 3: flags, their outcomes, and a Warden's removal.
import { expect, test } from "vitest";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import { reduceEvents } from "../reduce.ts";
import { onPost, POST, published } from "../testing/chronicleEvents.ts";
import {
  BRAN,
  CATO,
  DARA,
  EDDA,
  entityId,
  makeEvent,
  ROOT,
  reportFields,
} from "../testing/fixtures.ts";
import {
  dismissal,
  flag,
  MODERATION_LOG,
  removal,
  SECOND_STEWARD,
  WARDEN,
} from "../testing/moderationEvents.ts";
import { gallantGrant } from "../testing/questEvents.ts";

const reduce = (events: readonly SignedEvent[]) =>
  reduceEvents([...MODERATION_LOG, ...events], ROOT.publicKey);

const post = published(BRAN, 3, "member", { auth: gallantGrant(BRAN) });
const edit = onPost(
  EVENT.postEdited,
  BRAN,
  4,
  { body: "Invented, edited", media: [] },
  { auth: gallantGrant(BRAN) },
);

test("a flag waits in the queue until an outcome by a Warden or Steward names it", () => {
  const first = flag(CATO, post.id, 5);
  const second = flag(EDDA, post.id, 5);
  const open = reduce([post, first, second]).moderation.flags;
  expect(open[first.id]).toMatchObject({
    target: post.id,
    reason: "harm",
    by: CATO.publicKey,
    closedBy: null,
  });

  const byGallant = dismissal([first], 6, { auth: gallantGrant(BRAN) }, BRAN);
  const byWarden = dismissal([first], 7);
  const state = reduce([post, first, second, byGallant, byWarden]);
  expect(state.skipped[byGallant.id]).toBe("unauthorized");
  expect(state.moderation.flags[first.id]?.closedBy).toBe(byWarden.id);
  expect(state.moderation.flags[second.id]?.closedBy).toBeNull();
});

test("a flag must go to Wardens and Stewards alone", () => {
  const open = flag(CATO, post.id, 5, { visibility: "circle" });
  const state = reduce([post, open]);
  expect(state.skipped[open.id]).toBe("wrong_visibility");
  expect(state.moderation.flags[open.id]).toBeUndefined();
});

test("a Warden's removal erases a post and its edits, and closes the flags it names", () => {
  const raised = flag(CATO, post.id, 5);
  const removed = removal(post, 6, { auth: WARDEN }, DARA, [raised]);
  const state = reduce([post, edit, raised, removed]);
  expect(state.chronicle.posts[POST]).toMatchObject({
    deleted: true,
    body: null,
  });
  expect(state.moderation.removals[post.id]).toMatchObject({
    event: removed.id,
    by: DARA.publicKey,
    reason: "Invented: off topic",
  });
  expect(state.moderation.flags[raised.id]?.closedBy).toBe(removed.id);
});

test("only a holder of handle_flags removes, and only Chronicle and Quest content", () => {
  const byGallant = removal(post, 6, { auth: gallantGrant(BRAN) }, BRAN);
  const asGallant = reduce([post, byGallant]);
  expect(asGallant.skipped[byGallant.id]).toBe("unauthorized");
  expect(asGallant.chronicle.posts[POST]?.deleted).toBe(false);

  const report = makeEvent({
    type: EVENT.reportSubmitted,
    by: CATO,
    entity: entityId("a-report"),
    lamport: 3,
    fields: reportFields("Invented"),
    visibility: "role:warden",
  });
  const ofReport = removal(report, 6);
  const state = reduce([report, ofReport]);
  expect(state.skipped[ofReport.id]).toBe("not_removable");
  expect(state.reports[report.header.entity]).toBeDefined();
});

test("a Steward removes as a Warden does", () => {
  const bySteward = removal(post, 6, { auth: SECOND_STEWARD }, EDDA);
  expect(reduce([post, bySteward]).chronicle.posts[POST]?.deleted).toBe(true);
});
