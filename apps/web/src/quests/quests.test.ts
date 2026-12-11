// Quests and Musters on the device (ADR-026): what each member may do comes from the
// same table the Keep uses; proposing, publishing, joining and answering reach other
// devices through a sync; the last place resolves alike everywhere (TEST-026); a kept
// place is shown only to attendees. Everyone and everything here is invented.
import { CIRCLE } from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { type Device, member, relay } from "../dispatch/testing/relay.ts";
import {
  parseQuests,
  type QuestItem,
  type QuestRights,
} from "../store/questMessages.ts";
import { searchHeld } from "./questSearch.ts";
import {
  type Proposal,
  ProposalError,
  proposalPayload,
} from "./questService.ts";

async function rightsOf(device: Device): Promise<QuestRights> {
  const rights = (await device.quests.view()).scopes.find(
    (s) => s.scope === CIRCLE,
  );
  if (rights === undefined) throw new Error("no Quest rights in the Circle");
  return rights;
}

async function only(
  device: Device,
  kind: "quest" | "muster",
): Promise<QuestItem> {
  const item = (await device.quests.view()).items.find((i) => i.kind === kind);
  if (item === undefined) throw new Error(`no ${kind} on this device`);
  return item;
}

const proposal = (overrides: Partial<Proposal> = {}): Proposal => ({
  kind: "quest",
  title: "  Mend the Millbrook fences  ",
  description: "Invented work",
  crafts: ["carpentry"],
  cell: "u33dc",
  capacity: 0,
  order: false,
  starts: null,
  ends: null,
  zone: null,
  quest: null,
  ...overrides,
});

const MUSTER = {
  kind: "muster",
  starts: 1_000,
  zone: "Europe/Berlin",
} as const;

test("each member is offered what the table allows them", async () => {
  const gallant = await member("Bran", ["gallant"]);
  const squire = await member("Cato");
  const steward = await member("Alda", ["steward"]);
  expect(await rightsOf(gallant)).toMatchObject({
    mayPropose: true,
    mayJoin: true,
  });
  expect(await rightsOf(squire)).toMatchObject({
    mayPropose: false,
    mayJoin: true,
    joinGrant: null,
  });
  expect((await rightsOf(steward)).stewardGrant).not.toBeNull();
  expect((await rightsOf(gallant)).stewardGrant).toBeNull();
});

test("a proposal waits for a Steward, then is joined across devices", async () => {
  const gallant = await member("Bran", ["gallant"]);
  const steward = await member("Alda", ["steward"]);
  const squire = await member("Cato");
  const devices = [gallant, steward, squire];
  await gallant.quests.propose(await rightsOf(gallant), proposal());
  relay(devices);
  expect((await only(gallant, "quest")).title).toBe(
    "Mend the Millbrook fences",
  );
  expect((await squire.quests.view()).items).toEqual([]);
  await steward.quests.publish(
    await only(steward, "quest"),
    await rightsOf(steward),
    false,
  );
  relay(devices);
  const quest = await only(squire, "quest");
  await squire.quests.join(quest, await rightsOf(squire), true);
  relay(devices);
  expect(await only(gallant, "quest")).toMatchObject({
    published: true,
    places: 1,
  });
  expect((await only(squire, "quest")).seat).toBe("place");
});

test("two members taking the last place offline see the same winner (TEST-026)", async () => {
  const organizer = await member("Bran", ["gallant", "steward"]);
  const dara = await member("Dara");
  const edda = await member("Edda");
  const devices = [organizer, dara, edda];
  const rights = await rightsOf(organizer);
  await organizer.quests.propose(rights, proposal({ ...MUSTER, capacity: 1 }));
  await organizer.quests.publish(
    await only(organizer, "muster"),
    rights,
    false,
  );
  relay(devices);
  for (const device of [dara, edda]) {
    await device.quests.answer(
      await only(device, "muster"),
      await rightsOf(device),
      "going",
    );
  }
  relay(devices);
  const seats = await Promise.all(
    [dara, edda].map(async (device) => (await only(device, "muster")).seat),
  );
  expect([...seats].sort()).toEqual(["place", "waiting"]);
  const counted = await only(organizer, "muster");
  expect(counted).toMatchObject({ places: 1, waiting: 1, hasPlaces: false });
});

test("a place kept for attendees is shown to those going, not to those waiting", async () => {
  const organizer = await member("Bran", ["gallant", "steward"]);
  const going = await member("Dara");
  const late = await member("Edda");
  const devices = [organizer, going, late];
  const rights = await rightsOf(organizer);
  await organizer.quests.propose(rights, proposal({ ...MUSTER, capacity: 1 }));
  await organizer.quests.publish(
    await only(organizer, "muster"),
    rights,
    false,
  );
  relay(devices);
  await going.quests.answer(
    await only(going, "muster"),
    await rightsOf(going),
    "going",
  );
  relay(devices);
  await late.quests.answer(
    await only(late, "muster"),
    await rightsOf(late),
    "going",
  );
  const where = {
    address: "1 Invented Lane",
    point: "u33dc0b1x",
    forAttendees: true,
  };
  await organizer.quests.place(await only(organizer, "muster"), rights, where);
  relay(devices);
  expect((await only(going, "muster")).place?.address).toBe("1 Invented Lane");
  expect((await only(late, "muster")).place).toBeNull();
});

test("the device searches only what the Keep lists, in its order", async () => {
  const gallant = await member("Bran", ["gallant", "steward"]);
  const rights = await rightsOf(gallant);
  await gallant.quests.propose(rights, proposal({ title: "Unpublished" }));
  await gallant.quests.propose(
    rights,
    proposal({ ...MUSTER, title: "Harvest" }),
  );
  await gallant.quests.publish(await only(gallant, "muster"), rights, false);
  const items = (await gallant.quests.view()).items;
  expect(searchHeld(items, {}).map((item) => item.title)).toEqual(["Harvest"]);
  expect(searchHeld(items, { kind: "quest" })).toEqual([]);
});

test("a proposal needs a title, and a Muster its start and zone", () => {
  expect(() => proposalPayload(proposal({ title: " " }))).toThrow(
    ProposalError,
  );
  const noStart = proposal({ kind: "muster", zone: "UTC" });
  expect(() => proposalPayload(noStart)).toThrow(ProposalError);
  expect(proposalPayload(proposal())).not.toHaveProperty("starts");
});

test("the worker's answer parses back to the view it was built as", async () => {
  const organizer = await member("Bran", ["gallant", "steward"]);
  const rights = await rightsOf(organizer);
  await organizer.quests.propose(rights, proposal({ ...MUSTER, capacity: 2 }));
  await organizer.quests.answer(
    await only(organizer, "muster"),
    rights,
    "maybe",
  );
  const view = await organizer.quests.view();
  expect(parseQuests(JSON.parse(JSON.stringify(view)))).toEqual(view);
});
