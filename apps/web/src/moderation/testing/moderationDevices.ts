// Devices for moderation tests (ADR-028): a Warden, a post's author and two members
// who flag it, relayed as a Keep would. Everyone and everything here is invented.
import { CIRCLE } from "@gallants/protocol/testing";
import { type Device, member, relay } from "../../dispatch/testing/relay.ts";
import type {
  FlagGroup,
  ModerationRights,
  SanctionItem,
} from "../../store/moderationMessages.ts";

export async function rightsOf(device: Device): Promise<ModerationRights> {
  const rights = (await device.moderation.view()).scopes.find(
    (s) => s.scope === CIRCLE,
  );
  if (rights === undefined) throw new Error("no moderation rights here");
  return rights;
}

export async function firstGroup(device: Device): Promise<FlagGroup> {
  const [group] = (await device.moderation.view()).queue;
  if (group === undefined) throw new Error("the queue is empty");
  return group;
}

export async function onlySanction(device: Device): Promise<SanctionItem> {
  const [sanction] = (await device.moderation.view()).sanctions;
  if (sanction === undefined) throw new Error("no sanction on this device");
  return sanction;
}

/** Bran posts; Cato, then Edda, flag the post. */
export async function flaggedPost() {
  const warden = await member("Dara", ["warden"]);
  const author = await member("Bran", ["gallant"]);
  const squire = await member("Cato");
  const other = await member("Edda", ["gallant"]);
  const devices = [warden, author, squire, other];
  const posting = (await author.chronicle.view()).scopes.find(
    (s) => s.scope === CIRCLE,
  );
  if (posting === undefined) throw new Error("Bran cannot post here");
  await author.chronicle.publish(posting, "member", "Invented rude words", []);
  relay(devices);
  const [post] = (await squire.chronicle.view()).posts;
  if (post === undefined) throw new Error("the post did not arrive");
  await squire.moderation.flag(await rightsOf(squire), post.event, "harm", "");
  relay(devices);
  const note = " Invented: said twice ";
  await other.moderation.flag(await rightsOf(other), post.event, "spam", note);
  relay(devices);
  return { warden, author, squire, other, devices, post };
}
