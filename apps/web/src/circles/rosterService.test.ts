// ADR-023, decisions 1 and 3, on a device: the card follows the profile in each
// Circle, leaving empties it, and a Steward confirms a craft and withdraws that.
import { cardEntity, EVENT, generateRootSecret } from "@gallants/protocol";
import { expect, test } from "vitest";
import { service } from "../account/testing/fakes.ts";

const NAMED = {
  alias: "Ines Marlowe",
  craft: "first-aid",
  level: "expert",
  cell: "gcwf4",
} as const;

/** A device whose named persona founded a Chapter, so is its member and Steward. */
async function founder() {
  const device = service();
  await device.accounts.create(generateRootSecret());
  await device.accounts.saveFirstProfile("masked", { ...NAMED, alias: "Wren" });
  const account = await device.accounts.saveFirstProfile("named", NAMED);
  const scope = await device.circles.found({
    kind: "chapter",
    name: "Chapter of Larkmere",
    description: "Invented Chapter",
    join: "request",
    coFounders: [],
  });
  const me = account.named.key;
  const entry = async () =>
    (await device.circles.view(scope)).roster.find((e) => e.persona === me);
  const cards = () =>
    device.events.filter(
      ({ header }) =>
        header.type === EVENT.profileSet && header.scope === scope,
    );
  return { ...device, scope, me, entry, cards };
}

test("the card is the profile in the Circle, written once and split by audience", async () => {
  const { accounts, roster, scope, me, entry, cards } = await founder();
  expect((await entry())?.fields).toEqual({});
  expect(await roster.syncCards()).toBe(1);
  const [first] = cards();
  expect(first?.header).toMatchObject({
    entity: cardEntity(scope, me),
    author: me,
    visibility: "circle",
  });
  const shown = {
    name: "Ines Marlowe",
    area: "gcwf4",
    "craft:first-aid": "expert",
  };
  expect((await entry())?.fields).toEqual(shown);
  expect(await roster.syncCards()).toBe(0);

  await accounts.changeAvailability("named", { kind: "now", isOn: true });
  await accounts.changeProfile("named", {
    alias: "Ines Marlowe",
    cell: "gcwf4",
    crafts: [{ craft: "carpentry", level: "capable" }],
    languages: ["pl"],
    radius: 10,
  });
  expect(await roster.syncCards()).toBe(2);
  const [, circle, marshals] = cards();
  expect(circle?.payload?.fields).toEqual({
    "craft:first-aid": "",
    "craft:carpentry": "capable",
    languages: "pl",
  });
  expect(marshals?.header.visibility).toBe("role:marshal");
  expect(Object.keys(marshals?.payload?.fields ?? {}).sort()).toEqual([
    "availability:now",
    "radius",
  ]);
  expect((await entry())?.fields).toMatchObject({
    "craft:carpentry": "capable",
    radius: "10",
  });
  expect((await entry())?.fields["craft:first-aid"]).toBeUndefined();
  // The masked persona joined nothing, so nothing of it is written anywhere.
  expect(cards().every((event) => event.header.author === me)).toBe(true);
});

test("a Steward confirms a craft and withdraws it; no credential is stored", async () => {
  const { circles, roster, scope, me, entry, events } = await founder();
  await roster.confirmCraft(scope, me, "first-aid");
  expect((await entry())?.confirmed).toEqual(["first-aid"]);
  const [confirmation] = (await circles.view(scope)).confirmations;
  expect(confirmation).toMatchObject({
    member: me,
    craft: "first-aid",
    by: me,
  });
  const written = events.find((e) => e.header.type === EVENT.craftConfirmed);
  expect(Object.keys(written?.payload ?? {}).sort()).toEqual([
    "craft",
    "member",
    "salt",
  ]);

  await roster.withdrawConfirmation(scope, confirmation?.id ?? "");
  expect((await entry())?.confirmed).toEqual([]);
  expect((await circles.view(scope)).confirmations).toEqual([]);
});

test("leaving empties the card, then ends the membership", async () => {
  const { circles, roster, scope, me, entry, events, cards } = await founder();
  expect(await roster.syncCards()).toBe(1);
  const before = cards().length;
  await roster.leave(scope);
  const emptied = cards().slice(before);
  expect(emptied.map((event) => event.header.visibility)).toEqual(["circle"]);
  expect(Object.values(emptied[0]?.payload?.fields ?? {})).toEqual([
    "",
    "",
    "",
  ]);
  expect(events.at(-1)?.header.type).toBe(EVENT.membershipLeft);
  expect(await entry()).toBeUndefined();
  const mine = (await circles.view(scope)).members.find(
    (member) => member.persona === me,
  );
  expect(mine?.status).toBe("gone");
  expect(await roster.syncCards()).toBe(0);
});

test("every sync writes the cards first, so they go out with it", async () => {
  const { accounts, cards, syncs } = await founder();
  expect(cards()).toHaveLength(0);
  await accounts.sync(false);
  expect(cards()).toHaveLength(1);
  const exchanges = syncs.length;
  // Nothing more to write, so a second sync is one exchange and no new card.
  await accounts.sync(false);
  expect(cards()).toHaveLength(1);
  expect(syncs).toHaveLength(exchanges * 2);
});
