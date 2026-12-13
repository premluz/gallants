// The Keep console on the device (ADR-028, decisions 13 and 15): only a holder of
// `manage_order` uses it; a founding approval reaches the founder's device and a skill
// entry reaches every member's craft list through a sync, each waiting until a Keep
// accepts it. Everyone here is invented.
import { EVENT, ORDER_SCOPE } from "@gallants/protocol";
import { entityId, makeEvent, ROOT } from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { craftOf } from "../account/craftList.ts";
import { circleCode } from "../circles/circleEvents.ts";
import { registered, relay } from "../dispatch/testing/relay.ts";
import { parseKeepStatus } from "../store/keepMessages.ts";
import { SkillError } from "./skillEntry.ts";

const SENESCHAL_LAMPORT = 5;

async function seneschal(alias: string) {
  const device = await registered(alias);
  device.events.push(
    makeEvent({
      type: EVENT.roleGranted,
      by: ROOT,
      scope: ORDER_SCOPE,
      entity: entityId(`seneschal-${alias}`),
      lamport: SENESCHAL_LAMPORT,
      fields: { grantee: device.me, role: "seneschal" },
    }),
  );
  return device;
}

const orderRelay = (devices: Parameters<typeof relay>[0]) =>
  relay(devices, [], ORDER_SCOPE);

test("only a holder of manage_order uses the console", async () => {
  const alda = await seneschal("Alda");
  const bran = await registered("Bran");
  expect((await alda.keep.view()).rights?.persona).toBe(alda.me);
  expect(await bran.keep.view()).toMatchObject({ rights: null, skills: {} });
  // What Bran would hand to the founding key's holder to become one (DOC-019).
  expect(await bran.keep.personaCode()).toBe(bran.me);
  const code = circleCode("chapter", ROOT.publicKey);
  await expect(bran.keep.recognize(code)).rejects.toThrow("manage_order");
});

test("a founding approval reaches the founder and waits until accepted", async () => {
  const alda = await seneschal("Alda");
  const cato = await registered("Cato");
  const scope = await cato.circles.found({
    kind: "fellowship",
    name: "Invented Fellowship of the Weir",
    description: "Invented Fellowship",
    join: "request",
    coFounders: [],
  });
  const circle = (await cato.circles.view(scope)).foundingKey;
  await expect(alda.keep.recognize("not a code")).rejects.toThrow(
    "not a recognition code",
  );
  alda.accept();
  await alda.keep.recognize(circleCode("fellowship", circle));
  const view = await alda.keep.view();
  expect(view.recognized).toContainEqual({
    foundingKey: circle,
    kind: "fellowship",
  });
  expect(view.waiting).toBe(1);
  alda.accept();
  expect((await alda.keep.view()).waiting).toBe(0);
  orderRelay([alda, cato]);
  expect((await cato.circles.list())[0]?.kind).toBe("fellowship");
});

test("a skill entry reaches a member's craft list; a bad one is refused", async () => {
  const alda = await seneschal("Alda");
  const bran = await registered("Bran");
  await alda.keep.setSkill({
    key: "river-rescue",
    label: "Invented river rescue",
    group: "health",
    isRegulated: true,
    isRetired: false,
  });
  orderRelay([alda, bran]);
  const craft = craftOf(await bran.accounts.crafts(), "river-rescue");
  expect(craft).toMatchObject({ group: "health", isRegulated: true });
  const draft = { label: "x", group: "", isRegulated: false, isRetired: false };
  await expect(
    alda.keep.setSkill({ ...draft, key: "River Rescue" }),
  ).rejects.toThrow(SkillError);
  await expect(
    alda.keep.setSkill({ ...draft, key: "ok", label: " " }),
  ).rejects.toThrow("needs a label");
});

test("the Keep's status is checked as it crosses to the page", () => {
  const status = {
    circles: [{ scope: "circle:ab", recognized: null, events: 3, bytes: 90 }],
    sync: { sessions: 1, refusals: 0 },
    lastBackup: null,
    version: "0.1.0",
  };
  expect(parseKeepStatus(status)).toEqual(status);
  expect(() => parseKeepStatus({ ...status, sync: null })).toThrow(
    "Keep status",
  );
  const unknownKind = [{ ...status.circles[0], recognized: "guild" }];
  expect(() => parseKeepStatus({ ...status, circles: unknownKind })).toThrow(
    "Circle kind",
  );
});
