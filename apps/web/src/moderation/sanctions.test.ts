// Sanctions on the device (ADR-028, decisions 4 to 6): imposed by a Warden, appealed
// once by the member, and reviewed by a Steward who did not impose them; an appeal no
// other Steward can review waits. Everyone and everything here is invented.
import { expect, test } from "vitest";
import { NOW } from "../account/testing/fakes.ts";
import { member, relay } from "../dispatch/testing/relay.ts";
import {
  firstGroup,
  flaggedPost,
  onlySanction,
  rightsOf,
} from "./testing/moderationDevices.ts";

const DAY = 86_400_000;

test("a suspension is appealed and lifted by a Steward who did not impose it", async () => {
  const { warden, author, devices } = await flaggedPost();
  const steward = await member("Alda", ["steward"]);
  const all = [...devices, steward];
  const group = await firstGroup(warden);
  await warden.moderation.impose(await rightsOf(warden), {
    member: author.me,
    kind: "suspension",
    reason: "Invented: rude twice",
    until: NOW + DAY,
    flags: group.flags.map((f) => f.id),
  });
  relay(all);
  const imposed = await onlySanction(author);
  expect(imposed).toMatchObject({ kind: "suspension", mayAppeal: true });
  await author.moderation.appeal(imposed, await rightsOf(author), "Sorry");
  relay(all);
  expect(await onlySanction(warden)).toMatchObject({ mayReview: false });
  const appealed = await onlySanction(steward);
  expect(appealed).toMatchObject({
    appeal: { text: "Sorry" },
    mayReview: true,
    awaitsReviewer: false,
  });
  await steward.moderation.review(
    appealed,
    await rightsOf(steward),
    false,
    "Invented: lifted",
  );
  relay(all);
  expect(await onlySanction(author)).toMatchObject({
    review: { upheld: false, reason: "Invented: lifted" },
    mayAppeal: false,
  });
});

test("an appeal with no other Steward to review it waits", async () => {
  const steward = await member("Alda", ["steward"]);
  const gallant = await member("Bran", ["gallant"]);
  const devices = [steward, gallant];
  await steward.moderation.impose(await rightsOf(steward), {
    member: gallant.me,
    kind: "warning",
    reason: "Invented",
    until: null,
    flags: [],
  });
  relay(devices);
  await gallant.moderation.appeal(
    await onlySanction(gallant),
    await rightsOf(gallant),
    "Invented case",
  );
  relay(devices);
  expect(await onlySanction(steward)).toMatchObject({
    mayReview: false,
    awaitsReviewer: true,
  });
});
