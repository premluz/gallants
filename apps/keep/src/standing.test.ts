// TASK-052 (ADR-023, decision 16; Q-028): a Keep's cursor only moves forward, so a
// device whose own standing changes pulls the scope again from the start.
import { EVENT, membershipEntity, type SignedEvent } from "@gallants/protocol";
import {
  ALDA,
  DARA,
  EDDA,
  entityId,
  makeEvent,
  ROOT,
  reportFields,
} from "@gallants/protocol/testing";
import { LocalStore } from "@gallants/store";
import { openMemoryDriver } from "@gallants/store/wasm";
import { expect, test, vi } from "vitest";
import { Keep } from "./keep.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import { FaultyTransport } from "./testing/faulty-transport.ts";
import { allIds, found, syncUntilSettled } from "./testing/harness.ts";
import { CIRCLE, member, roles, steward } from "./testing/scenario.ts";

const FOR_WARDENS = "role:warden+participants";
const EARLIER = entityId("s-earlier");

/** Edda's Report, which Dara may read only as a Warden. */
const earlier = makeEvent({
  type: EVENT.reportSubmitted,
  by: EDDA,
  entity: EARLIER,
  lamport: 4,
  visibility: FOR_WARDENS,
  fields: reportFields("Invented earlier need"),
});

const grant = makeEvent({
  type: EVENT.roleGranted,
  by: ROOT,
  entity: entityId("s-grant-warden"),
  lamport: 5,
  fields: { grantee: DARA.publicKey, role: "warden" },
});

const revoked = makeEvent({
  type: EVENT.roleRevoked,
  by: ROOT,
  entity: grant.header.entity,
  lamport: 6,
});

async function fixture() {
  const keep = await Keep.open(
    sqliteStorage(await openMemoryDriver()),
    ROOT.publicKey,
  );
  await found(keep);
  const transport = new FaultyTransport(keep, {
    seed: 1,
    cutRate: 0,
    reader: DARA.publicKey,
  });
  const clock = { now: 0 };
  const device = new LocalStore(
    await openMemoryDriver(),
    ROOT.publicKey,
    () => clock.now,
  );
  const arrive = async (...events: SignedEvent[]) => {
    const outcomes = await keep.push(events);
    expect(outcomes.filter((o) => o.status !== "accepted")).toEqual([]);
    await syncUntilSettled(device, transport, clock);
  };
  const served = async () =>
    (await allIds(keep, CIRCLE, DARA.publicKey)).length;
  return { device, arrive, served, transport, keep };
}

test("a member made a Warden is served the Reports written before the grant", async () => {
  const { device, arrive, served } = await fixture();
  await arrive(member(EDDA, 3), earlier);
  expect(device.countEntity(EARLIER)).toBe(0);
  const before = device.countEvents(CIRCLE);

  await arrive(grant);
  expect(device.countEntity(EARLIER)).toBe(1);
  expect(Object.keys(device.readModel(CIRCLE).reports)).toEqual([EARLIER]);
  // The grant and the Report, and nothing a second time.
  expect(device.countEvents(CIRCLE)).toBe(before + 2);
  expect(device.countEvents(CIRCLE)).toBe(await served());
});

test("a Warden revoked loses what only a Warden reads, and it does not come back", async () => {
  const { device, arrive, served } = await fixture();
  await arrive(member(EDDA, 3), earlier, grant);
  expect(device.countEntity(EARLIER)).toBe(1);

  await arrive(revoked);
  expect(device.countEntity(EARLIER)).toBe(0);
  expect(device.readModel(CIRCLE).reports).toEqual({});
  expect(device.countEvents(CIRCLE)).toBe(await served());
  // A later sync changes nothing: the revocation is no longer fresh.
  await arrive();
  expect(device.countEntity(EARLIER)).toBe(0);
});

test("the scope is pulled from the start once for one's own grant, never for another's", async () => {
  const { arrive, transport } = await fixture();
  const pull = vi.spyOn(transport, "pull");
  const restarts = () =>
    pull.mock.calls.filter(([scope, cursor]) => scope === CIRCLE && !cursor)
      .length;
  await arrive(member(EDDA, 3), earlier);
  expect(restarts()).toBe(1);
  const others = makeEvent({
    type: EVENT.roleGranted,
    by: ROOT,
    entity: entityId("s-grant-edda"),
    lamport: 5,
    fields: { grantee: EDDA.publicKey, role: "herald" },
  });
  await arrive(others);
  expect(restarts()).toBe(1);
  await arrive(grant);
  expect(restarts()).toBe(2);
  await arrive();
  expect(restarts()).toBe(2);
});

test("a removed member is served only their own events, not the removal (Q-030)", async () => {
  const { device, arrive, keep } = await fixture();
  await arrive(member(EDDA, 3), earlier, ...roles);
  const held = device.countEvents(CIRCLE);
  const removal = makeEvent({
    type: EVENT.membershipRemoved,
    by: ALDA,
    entity: membershipEntity(CIRCLE, DARA.publicKey),
    lamport: 7,
    auth: steward,
    fields: { member: DARA.publicKey },
  });
  await arrive(removal);
  const own = member(DARA).id;
  expect(await allIds(keep, CIRCLE, DARA.publicKey)).toEqual([own]);
  // So the device never reduces its own removal, and keeps what it held.
  expect(device.countEvents(CIRCLE)).toBe(held);
  expect(device.readModel(CIRCLE).memberships[DARA.publicKey]?.status).toBe(
    "member",
  );
});
