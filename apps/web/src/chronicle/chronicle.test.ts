// The Chronicle on the device (ADR-025): what each member may do comes from the same
// table the Keep uses, and posts, edits, deletions, pins, comments and reactions
// reach other devices through a sync. Everyone here is invented.
import { EVENT, ORDER_SCOPE, sha256HexOfBytes } from "@gallants/protocol";
import { CIRCLE, entityId, makeEvent, ROOT } from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { type Device, member, relay } from "../dispatch/testing/relay.ts";
import type { ScopeRights } from "../store/chronicleMessages.ts";
import { toBase64 } from "./chronicleImages.ts";

async function rightsIn(device: Device, scope = CIRCLE): Promise<ScopeRights> {
  const view = await device.chronicle.view();
  const rights = view.scopes.find((s) => s.scope === scope);
  if (rights === undefined) throw new Error(`no rights in ${scope}`);
  return rights;
}

async function onlyPost(device: Device) {
  const [post] = (await device.chronicle.view()).posts;
  if (post === undefined) throw new Error("no post on this device");
  return post;
}

test("each member is offered what the table allows them", async () => {
  const herald = await member("Alda", ["herald"]);
  const gallant = await member("Bran", ["gallant"]);
  const squire = await member("Cato");
  expect(await rightsIn(herald)).toMatchObject({
    mayPublish: true,
    mayPost: true,
  });
  expect(await rightsIn(gallant)).toMatchObject({
    mayPublish: false,
    mayPost: true,
  });
  expect(await rightsIn(squire)).toMatchObject({
    mayPublish: false,
    mayPost: false,
    mayReact: true,
  });
  // Any member of a Circle may answer in the Order's Chronicle (decision 1).
  expect(await rightsIn(squire, ORDER_SCOPE)).toMatchObject({
    mayPost: false,
    mayReact: true,
  });
});

test("news is pinned, answered and reacted to across devices", async () => {
  const herald = await member("Alda", ["herald"]);
  const gallant = await member("Bran", ["gallant"]);
  const devices = [herald, gallant];
  const heraldRights = await rightsIn(herald);
  await herald.chronicle.publish(
    heraldRights,
    "news",
    "  The hall opens at nine  ",
    [],
  );
  relay(devices);
  const news = await onlyPost(gallant);
  expect(news).toMatchObject({
    kind: "news",
    body: "The hall opens at nine",
    name: "Alda",
  });
  await herald.chronicle.pin(news, heraldRights, true, true);
  const bran = await rightsIn(gallant);
  await gallant.chronicle.comment(news, bran, "I will bring chairs");
  relay(devices);
  const answered = await onlyPost(herald);
  expect(answered).toMatchObject({ pinned: true, urgent: true });
  const [remark] = answered.comments;
  if (remark === undefined) throw new Error("the comment did not arrive");
  expect(remark).toMatchObject({ body: "I will bring chairs", name: "Bran" });
  await herald.chronicle.react(answered, heraldRights, "thanks", remark);
  await gallant.chronicle.react(answered, bran, "celebrate");
  relay(devices);
  const reacted = await onlyPost(gallant);
  expect(reacted.reactions).toEqual([
    { reaction: "celebrate", count: 1, isMine: true },
  ]);
  expect(reacted.comments[0]?.reactions).toEqual([
    { reaction: "thanks", count: 1, isMine: false },
  ]);
});

test("an author edits, then deletes, leaving a tombstone everywhere", async () => {
  const gallant = await member("Bran", ["gallant"]);
  const reader = await member("Cato");
  const devices = [gallant, reader];
  await gallant.chronicle.publish(
    await rightsIn(gallant),
    "member",
    "Spare ladder",
    [],
  );
  await gallant.chronicle.edit(await onlyPost(gallant), "Spare ladder, 3 m");
  relay(devices);
  expect(await onlyPost(reader)).toMatchObject({
    body: "Spare ladder, 3 m",
    edited: true,
  });
  await gallant.chronicle.remove(await onlyPost(gallant));
  relay(devices);
  expect(await onlyPost(reader)).toMatchObject({ body: null, deleted: true });
  await expect(
    gallant.chronicle.publish(await rightsIn(gallant), "member", "   ", []),
  ).rejects.toThrow("write something first");
});

test("the Order's news reaches the feed and takes comments under members", async () => {
  const squire = await member("Cato");
  const herald = makeEvent({
    type: EVENT.roleGranted,
    by: ROOT,
    entity: entityId("order-herald"),
    lamport: 1,
    scope: ORDER_SCOPE,
    fields: { grantee: ROOT.publicKey, role: "herald" },
  });
  squire.events.push(
    herald,
    makeEvent({
      type: EVENT.postPublished,
      by: ROOT,
      entity: entityId("order-news"),
      lamport: 2,
      scope: ORDER_SCOPE,
      visibility: "members",
      auth: herald,
      fields: { kind: "news", body: "Invented Order news", media: [] },
    }),
  );
  const news = await onlyPost(squire);
  expect(news).toMatchObject({ scope: ORDER_SCOPE, name: null });
  await squire.chronicle.comment(
    news,
    await rightsIn(squire, ORDER_SCOPE),
    "Welcome",
  );
  const sent = squire.events.at(-1);
  expect(sent?.header).toMatchObject({
    type: EVENT.commentAdded,
    scope: ORDER_SCOPE,
    visibility: "members",
  });
  expect((await onlyPost(squire)).comments[0]?.body).toBe("Welcome");
});

test("an Order Herald publishes the Order's news under their Order grant", async () => {
  const herald = await member("Dara");
  const grant = makeEvent({
    type: EVENT.roleGranted,
    by: ROOT,
    entity: entityId("order-herald-dara"),
    lamport: 1,
    scope: ORDER_SCOPE,
    fields: { grantee: herald.me, role: "herald" },
  });
  herald.events.push(grant);
  const rights = await rightsIn(herald, ORDER_SCOPE);
  expect(rights).toMatchObject({ mayPublish: true, newsGrant: grant.id });
  await herald.chronicle.publish(rights, "news", "Invented Order news", []);
  expect(herald.events.at(-1)?.header).toMatchObject({
    type: EVENT.postPublished,
    scope: ORDER_SCOPE,
    visibility: "members",
    auth: grant.id,
  });
});

test("a post cites a kept image by the SHA-256 of its bytes", async () => {
  const gallant = await member("Bran", ["gallant"]);
  const bytes = new TextEncoder().encode("Invented re-encoded image");
  const name = await gallant.chronicle.keepImage(bytes);
  expect(name).toBe(sha256HexOfBytes(bytes));
  await gallant.chronicle.publish(
    await rightsIn(gallant),
    "member",
    "Found a ladder",
    [name],
  );
  const post = await onlyPost(gallant);
  expect(post.media).toEqual([name]);
  const data = await gallant.chronicle.image(name, gallant.me);
  expect(data).toBe(toBase64(bytes));
});
