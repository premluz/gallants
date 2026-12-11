// Who pulls the Order's scope (ADR-025, decision 1): the Keep serves the Order's news
// only to a member of the Order, so a member's persona reads it; before there is one,
// the masked persona reads it for the recognitions. Everyone here is invented.
import { ORDER_SCOPE, personaScopeOf } from "@gallants/protocol";
import { expect, test } from "vitest";
import { member, registered } from "../dispatch/testing/relay.ts";

const pulled = (call: { scopes: string[] } | undefined) =>
  call?.scopes.includes(ORDER_SCOPE);

test("before any membership the masked persona reads the Order", async () => {
  const device = await registered("Wren");
  await device.accounts.sync(true);
  const [masked, named] = device.syncs;
  expect(pulled(masked)).toBe(true);
  expect(named?.scopes).toEqual([personaScopeOf(device.me)]);
});

test("a member of a recognized Circle reads the Order with that persona", async () => {
  const device = await member("Bran", ["gallant"]);
  await device.accounts.sync(true);
  const [masked, named] = device.syncs.slice(-2);
  expect(named?.persona).toBe(device.me);
  expect(pulled(named)).toBe(true);
  expect(pulled(masked)).toBe(false);
});
