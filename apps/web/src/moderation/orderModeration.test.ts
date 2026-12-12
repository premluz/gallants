// Moderation in the Order (ADR-028, decisions 1, 4 and 6): a Warden granted in the
// `order` scope works its queue, and only a holder of `manage_order` imposes or reviews
// a sanction there. Everyone here is invented.
import { EVENT, ORDER_SCOPE, type Role } from "@gallants/protocol";
import { entityId, makeEvent, ROOT } from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { registered } from "../dispatch/testing/relay.ts";

type Device = Awaited<ReturnType<typeof registered>>;

async function grantedInOrder(alias: string, role: Role) {
  const device = await registered(alias);
  device.events.push(
    makeEvent({
      type: EVENT.roleGranted,
      by: ROOT,
      entity: entityId(`order-${role}-${alias}`),
      lamport: 5,
      scope: ORDER_SCOPE,
      fields: { grantee: device.me, role },
    }),
  );
  return device;
}

const orderRights = async (device: Device) =>
  (await device.moderation.view()).scopes.find((s) => s.scope === ORDER_SCOPE);

test("an Order Warden works the queue but imposes nothing", async () => {
  const rights = await orderRights(await grantedInOrder("Wynn", "warden"));
  expect(rights?.flagsGrant).not.toBeNull();
  expect(rights?.sanctionGrant ?? null).toBeNull();
});

test("a Seneschal imposes and reviews sanctions in the Order", async () => {
  const rights = await orderRights(await grantedInOrder("Ysolde", "seneschal"));
  expect(rights?.sanctionGrant).not.toBeNull();
  expect(rights?.reviewGrant).not.toBeNull();
});

test("a member granted nothing in the Order is offered no Order moderation", async () => {
  expect(await orderRights(await registered("Bran"))).toBeUndefined();
});
