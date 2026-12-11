// ADR-025 on the Keep: the reducer's refusals hold on arrival, a Squire posts only under
// the Charter's `squires_post`, and the Order's news and comments are for members of
// the Order (decision 1). Every word is invented.
import {
  EVENT,
  type KeyPair,
  ORDER_SCOPE,
  type SignedEvent,
} from "@gallants/protocol";
import {
  ALDA,
  CATO,
  DARA,
  entityId,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import { openMemoryDriver } from "@gallants/store/wasm";
import { beforeEach, expect, test } from "vitest";
import { Keep } from "./keep.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import { allIds, found } from "./testing/harness.ts";

let keep: Keep;

beforeEach(async () => {
  keep = await Keep.open(
    sqliteStorage(await openMemoryDriver()),
    ROOT.publicKey,
  );
  await found(keep);
});

async function outcome(event: SignedEvent): Promise<string> {
  const [decided] = await keep.push([event]);
  if (decided === undefined) throw new Error("no outcome");
  return decided.status === "rejected" ? decided.reason : decided.status;
}

const memberPost = (lamport: number) =>
  makeEvent({
    type: EVENT.postPublished,
    by: DARA,
    entity: entityId(`dara-post-${lamport}`),
    lamport,
    fields: { kind: "member", body: "Invented", media: [] },
  });

test("a Squire posts once the Charter says squires_post is yes", async () => {
  expect(await outcome(memberPost(4))).toBe("unauthorized");
  const allowed = makeEvent({
    type: EVENT.charterSet,
    by: ROOT,
    entity: entityId("charter-squires"),
    lamport: 5,
    fields: { fields: { squires_post: "yes" } },
  });
  expect(await outcome(allowed)).toBe("accepted");
  expect(await outcome(memberPost(6))).toBe("accepted");
});

const ORDER_HERALD = makeEvent({
  type: EVENT.roleGranted,
  by: ROOT,
  entity: entityId("order-herald"),
  lamport: 3,
  scope: ORDER_SCOPE,
  fields: { grantee: ALDA.publicKey, role: "herald" },
});
const NEWS = entityId("order-news");

function orderNews(visibility: string): SignedEvent {
  return makeEvent({
    type: EVENT.postPublished,
    by: ALDA,
    entity: NEWS,
    lamport: 4,
    scope: ORDER_SCOPE,
    visibility,
    auth: ORDER_HERALD,
    fields: { kind: "news", body: "Invented news", media: [] },
  });
}

const commentBy = (by: KeyPair) =>
  makeEvent({
    type: EVENT.commentAdded,
    by,
    entity: NEWS,
    lamport: 5,
    scope: ORDER_SCOPE,
    visibility: "members",
    fields: { body: "Invented" },
  });

test("the Order's news and comments are for members of the Order", async () => {
  expect(await outcome(ORDER_HERALD)).toBe("accepted");
  expect(await outcome(orderNews("order"))).toBe("wrong_visibility");
  const news = orderNews("members");
  expect(await outcome(news)).toBe("accepted");
  // Dara is a member of a recognized Circle; Cato has no standing anywhere.
  expect(await outcome(commentBy(CATO))).toBe("not_order_member");
  const comment = commentBy(DARA);
  expect(await outcome(comment)).toBe("accepted");
  const daraReads = await allIds(keep, ORDER_SCOPE, DARA.publicKey);
  expect(daraReads).toEqual(expect.arrayContaining([news.id, comment.id]));
  const catoReads = await allIds(keep, ORDER_SCOPE, CATO.publicKey);
  expect(catoReads).not.toContain(news.id);
  expect(catoReads).not.toContain(comment.id);
});
