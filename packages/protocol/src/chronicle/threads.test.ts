// ADR-025, decisions 3 to 6: author-only edits, deletion by redaction with a
// tombstone, flat comments and one reaction per member per target.
import { expect, test } from "vitest";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import { reduceEvents } from "../reduce.ts";
import {
  onPost,
  POST,
  published,
  redaction,
} from "../testing/chronicleEvents.ts";
import { charter, grantRole } from "../testing/circleEvents.ts";
import {
  ALDA,
  admitted,
  BRAN,
  CATO,
  EDDA,
  namedMember,
  ROOT,
} from "../testing/fixtures.ts";

const HERALD = grantRole(ROOT, ALDA, "herald", 1);
const NEWS = published(ALDA, 2, "news", { auth: HERALD });
const MEMBERS = [namedMember(CATO), admitted(CATO), namedMember(EDDA)];
// CATO is a Squire, who may comment because the Charter allows Squires to post.
const SQUIRES_POST = charter(ROOT, { squires_post: "yes" }, 1);
const LOG = [HERALD, SQUIRES_POST, NEWS, ...MEMBERS];

const chronicleOf = (events: readonly SignedEvent[]) =>
  reduceEvents(events, ROOT.publicKey);
const editBy = (by: typeof ALDA, lamport: number, body: string) =>
  onPost(EVENT.postEdited, by, lamport, { body, media: [] });

test("only the author edits, and the last edit in protocol order wins", () => {
  const first = editBy(ALDA, 3, "First");
  const last = editBy(ALDA, 4, "Last");
  const byOther = editBy(BRAN, 5, "Not theirs");
  const state = chronicleOf([...LOG, last, byOther, first]);
  expect(state.chronicle.posts[POST]).toMatchObject({
    body: "Last",
    edited: true,
  });
  expect(state.skipped[byOther.id]).toBe("unauthorized");
});

test("a redacted post is a tombstone that keeps its comments in place", () => {
  const remark = onPost(EVENT.commentAdded, CATO, 3, { body: "Invented" });
  const state = chronicleOf([...LOG, remark, redaction(ALDA, NEWS, 4)]);
  expect(state.chronicle.posts[POST]).toMatchObject({
    author: ALDA.publicKey,
    body: null,
    kind: null,
    deleted: true,
  });
  expect(state.chronicle.comments[remark.id]?.post).toBe(POST);
  const gone = chronicleOf([...LOG, remark, redaction(CATO, remark, 4)]);
  expect(gone.chronicle.comments[remark.id]).toMatchObject({
    post: POST,
    body: null,
    deleted: true,
  });
  const late = editBy(ALDA, 5, "Too late");
  const afterDelete = chronicleOf([...LOG, redaction(ALDA, NEWS, 4), late]);
  expect(afterDelete.skipped[late.id]).toBe("deleted");
});

test("a member comments and edits only their own comment", () => {
  const remark = onPost(EVENT.commentAdded, CATO, 3, { body: "Invented" });
  const fix = (by: typeof ALDA) =>
    onPost(EVENT.commentEdited, by, 4, { comment: remark.id, body: "Fixed" });
  const notMember = onPost(EVENT.commentAdded, EDDA, 3, { body: "Hello" });
  const byOther = fix(ALDA);
  const state = chronicleOf([...LOG, remark, fix(CATO), byOther, notMember]);
  expect(state.chronicle.comments[remark.id]).toMatchObject({
    body: "Fixed",
    edited: true,
  });
  expect(state.skipped[byOther.id]).toBe("unauthorized");
  expect(state.skipped[notMember.id]).toBe("unauthorized");
});

test("each member's last reaction to a target holds; none takes it back", () => {
  const react = (lamport: number, reaction: string, comment?: string) =>
    onPost(EVENT.reactionSet, CATO, lamport, {
      reaction,
      ...(comment === undefined ? {} : { comment }),
    });
  const remark = onPost(EVENT.commentAdded, CATO, 3, { body: "Invented" });
  const onComment = react(4, "support", remark.id);
  const unknown = react(4, "seen", NEWS.id);
  const state = chronicleOf([
    ...LOG,
    remark,
    react(3, "thanks"),
    react(4, "celebrate"),
    onComment,
    unknown,
  ]);
  expect(state.chronicle.reactions[POST]).toEqual({
    [POST]: { [CATO.publicKey]: "celebrate" },
    [remark.id]: { [CATO.publicKey]: "support" },
  });
  expect(state.skipped[unknown.id]).toBe("no_comment");
  const cleared = chronicleOf([...LOG, react(3, "thanks"), react(4, "none")]);
  expect(cleared.chronicle.reactions[POST]).toEqual({ [POST]: {} });
});
