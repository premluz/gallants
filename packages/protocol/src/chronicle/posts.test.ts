// ADR-025, decisions 1, 2, 7 and 8: who may post, publish news, pin and post notices.
import { expect, test } from "vitest";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import { reduceEvents } from "../reduce.ts";
import {
  IN_ORDER,
  onPost,
  orderGrant,
  POST,
  published,
} from "../testing/chronicleEvents.ts";
import { charter, grantRole } from "../testing/circleEvents.ts";
import {
  ALDA,
  admitted,
  BRAN,
  CATO,
  DARA,
  entityId,
  makeEvent,
  namedMember,
  qualified,
  ROOT,
} from "../testing/fixtures.ts";

const HERALD = grantRole(ROOT, ALDA, "herald", 1);
const MARSHAL = grantRole(ROOT, DARA, "marshal", 1);
const GALLANT = qualified(BRAN);
const BRAN_GRANT = GALLANT[1];
const SQUIRE = [namedMember(CATO), admitted(CATO)];
const CIRCLE_LOG = [HERALD, MARSHAL, ...qualified(DARA), ...GALLANT, ...SQUIRE];
const OTHER = entityId("another-post");

const chronicleOf = (events: readonly SignedEvent[]) =>
  reduceEvents(events, ROOT.publicKey);

test("news needs a Herald or Steward; a Gallant posts as a member", () => {
  if (BRAN_GRANT === undefined) throw new Error("no Gallant grant");
  const news = published(ALDA, 2, "news", { auth: HERALD });
  const notNews = published(BRAN, 2, "news", { auth: BRAN_GRANT }, OTHER);
  const own = published(BRAN, 2, "member", { auth: BRAN_GRANT }, OTHER);
  const state = chronicleOf([...CIRCLE_LOG, news, notNews, own]);
  expect(state.chronicle.posts[POST]).toMatchObject({
    kind: "news",
    author: ALDA.publicKey,
    deleted: false,
  });
  expect(state.chronicle.posts[OTHER]?.kind).toBe("member");
  expect(state.skipped[notNews.id]).toBe("unauthorized");
});

test("a Squire posts only while the Charter says squires_post is yes", () => {
  const before = published(CATO, 2, "member");
  const allowed = charter(ROOT, { squires_post: "yes" }, 3);
  const after = published(CATO, 4, "member", {}, OTHER);
  const state = chronicleOf([...CIRCLE_LOG, before, allowed, after]);
  expect(state.skipped[before.id]).toBe("unauthorized");
  expect(state.chronicle.posts[OTHER]?.author).toBe(CATO.publicKey);
});

test("the Order takes news from its Heralds, under the members audience", () => {
  const herald = orderGrant(ROOT, ALDA, "herald");
  const news = published(ALDA, 2, "news", { ...IN_ORDER, auth: herald });
  const open = { scope: "order", visibility: "order", auth: herald };
  const tooWide = published(ALDA, 2, "news", open, OTHER);
  const member = published(BRAN, 2, "member", IN_ORDER, entityId("member"));
  const comment = onPost(EVENT.commentAdded, CATO, 3, { body: "Hi" }, IN_ORDER);
  const state = chronicleOf([herald, news, tooWide, member, comment]);
  expect(state.chronicle.posts[POST]?.kind).toBe("news");
  expect(state.skipped[tooWide.id]).toBe("wrong_visibility");
  expect(state.skipped[member.id]).toBe("member_post_in_order");
  expect(state.chronicle.comments[comment.id]?.author).toBe(CATO.publicKey);
});

test("a news holder pins and marks urgent; the last pin wins", () => {
  if (BRAN_GRANT === undefined) throw new Error("no Gallant grant");
  const news = published(ALDA, 2, "news", { auth: HERALD });
  const pin = (pinned: boolean, lamport: number) =>
    onPost(
      EVENT.postPinned,
      ALDA,
      lamport,
      { pinned, urgent: pinned },
      {
        auth: HERALD,
      },
    );
  const byGallant = onPost(
    EVENT.postPinned,
    BRAN,
    5,
    { pinned: false, urgent: false },
    { auth: BRAN_GRANT },
  );
  const state = chronicleOf([...CIRCLE_LOG, news, pin(true, 3), byGallant]);
  expect(state.chronicle.posts[POST]).toMatchObject({
    pinned: true,
    urgent: true,
  });
  expect(state.skipped[byGallant.id]).toBe("unauthorized");
  const unpinned = chronicleOf([
    ...CIRCLE_LOG,
    news,
    pin(true, 3),
    pin(false, 4),
  ]);
  expect(unpinned.chronicle.posts[POST]?.pinned).toBe(false);
});

const notice = (about: string, lamport: number, extra = {}) =>
  makeEvent({
    type: EVENT.noticePosted,
    by: DARA,
    entity: entityId(`notice-${about}-${lamport}`),
    lamport,
    auth: MARSHAL,
    fields: { about, craft: "carpentry", cell: "u33dc", count: 3, ...extra },
  });

test("a Marshal's notice carries no words; Deed notices wait for the Charter", () => {
  const call = notice("call", 2);
  const deedBefore = notice("deed", 2);
  const on = charter(ROOT, { deed_notices: "yes" }, 3);
  const deedAfter = notice("deed", 4);
  const worded = notice("call", 4, { note: "Invented words" });
  const state = chronicleOf([
    ...CIRCLE_LOG,
    call,
    deedBefore,
    on,
    deedAfter,
    worded,
  ]);
  const notices = state.chronicle.notices;
  expect(notices[call.header.entity]?.count).toBe(3);
  expect(notices[deedAfter.header.entity]?.about).toBe("deed");
  expect(state.skipped[deedBefore.id]).toBe("notices_off");
  expect(state.skipped[worded.id]).toBe("malformed");
});
