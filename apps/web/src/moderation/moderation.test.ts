// Moderation on the device (ADR-028, decisions 1 to 3 and 15): flags reach Wardens and
// Stewards grouped by target; dismissal and removal reach other devices through a sync;
// what this device wrote shows as pending until a Keep accepts it. Everyone and
// everything here is invented.
import { EVENT, FLAG_AUDIENCE, type KeyPair } from "@gallants/protocol";
import {
  CATO,
  CIRCLE,
  EDDA,
  entityId,
  makeEvent,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { NOW } from "../account/testing/fakes.ts";
import { member, relay } from "../dispatch/testing/relay.ts";
import type { FlagGroup } from "../store/moderationMessages.ts";
import { ModerationError } from "./moderationService.ts";
import {
  firstGroup,
  flaggedPost,
  rightsOf,
} from "./testing/moderationDevices.ts";

test("flags reach the queue grouped by target, oldest first", async () => {
  const { warden, author, squire } = await flaggedPost();
  const group = await firstGroup(warden);
  expect(group).toMatchObject({
    kind: "post",
    label: "Invented rude words",
  });
  // Neither flagger reads the other's flag, so the two are concurrent.
  expect(group.flags.map((f) => [f.reason, f.note]).sort()).toEqual([
    ["harm", null],
    ["spam", "Invented: said twice"],
  ]);
  expect((await rightsOf(warden)).flagsGrant).not.toBeNull();
  // The flagged author never learns who flagged; a Squire works no queue.
  expect(await author.moderation.view()).toMatchObject({
    queue: [],
    raised: [],
  });
  expect((await squire.moderation.view()).queue).toEqual([]);
});

test("the queue lists flags oldest first, whatever their order", async () => {
  const warden = await member("Dara", ["warden"]);
  const target = "ab".repeat(32);
  const raised = (by: KeyPair, lamport: number, createdAt: number) =>
    makeEvent({
      type: EVENT.flagRaised,
      by,
      entity: entityId(`flag-${lamport}`),
      lamport,
      createdAt,
      fields: { target, reason: "other" },
      visibility: FLAG_AUDIENCE,
    });
  warden.events.push(raised(CATO, 10, NOW + 1), raised(EDDA, 11, NOW));
  const group = await firstGroup(warden);
  expect(group.kind).toBe("member");
  expect(group.flags.map((f) => f.createdAt)).toEqual([NOW, NOW + 1]);
});

test("a flag is pending on its device until the Keep accepts it", async () => {
  const { squire } = await flaggedPost();
  const pendingOf = async () =>
    (await squire.moderation.view()).raised.flatMap((g) =>
      g.flags.map((f) => f.pending),
    );
  expect(await pendingOf()).toEqual([true]);
  squire.accept();
  expect(await pendingOf()).toEqual([false]);
});

test("a dismissal closes the flags it names", async () => {
  const { warden, devices } = await flaggedPost();
  const rights = await rightsOf(warden);
  await warden.moderation.dismiss(await firstGroup(warden), rights, "No harm");
  relay(devices);
  expect((await warden.moderation.view()).queue).toEqual([]);
});

test("a removal erases the post and its author reads why", async () => {
  const { warden, author, devices, post } = await flaggedPost();
  const rights = await rightsOf(warden);
  await warden.moderation.remove(await firstGroup(warden), rights, "Off topic");
  relay(devices);
  const [erased] = (await author.chronicle.view()).posts;
  expect(erased?.body ?? null).toBeNull();
  expect((await author.moderation.view()).removals).toEqual([
    {
      scope: CIRCLE,
      target: post.event,
      kind: "post",
      reason: "Off topic",
      createdAt: NOW,
      pending: false,
    },
  ]);
  expect((await warden.moderation.view()).queue).toEqual([]);
});

test("the device refuses what the Keep would refuse", async () => {
  const warden = await member("Dara", ["warden"]);
  const rights = await rightsOf(warden);
  const suspension = {
    member: warden.me,
    kind: "suspension",
    reason: "Invented",
    until: null,
    flags: [],
  } as const;
  await expect(warden.moderation.impose(rights, suspension)).rejects.toThrow(
    ModerationError,
  );
  const other = { ...suspension, member: "ab".repeat(32) };
  await expect(warden.moderation.impose(rights, other)).rejects.toThrow(
    "a suspension needs an end in the future",
  );
  const memberFlag: FlagGroup = {
    scope: CIRCLE,
    target: other.member,
    kind: "member",
    label: null,
    author: other.member,
    flags: [],
  };
  await expect(
    warden.moderation.remove(memberFlag, rights, "Invented"),
  ).rejects.toThrow("a member cannot be removed");
});
