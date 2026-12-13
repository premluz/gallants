// ADR-029, decisions 1 and 3 on the device: what a first pull brings raises nothing,
// what arrives later raises once, and a read mark stays on the device.
import { EVENT, type SignedEvent } from "@gallants/protocol";
import {
  admitted,
  CIRCLE,
  DARA,
  EDDA,
  entityId,
  makeEvent,
  namedMember,
  ROOT,
  reportFields,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { LocalStore } from "./store.ts";
import { openMemoryDriver } from "./wasm-driver.ts";
import type { KeepTransport } from "./wire.ts";

const grant = (label: string, role: string, lamport: number) =>
  makeEvent({
    type: EVENT.roleGranted,
    by: ROOT,
    entity: entityId(`nt-grant-${label}`),
    lamport,
    fields: { grantee: DARA.publicKey, role },
  });

const founded: SignedEvent[] = [
  namedMember(DARA),
  namedMember(EDDA),
  grant("warden", "warden", 2),
  admitted(DARA),
  admitted(EDDA),
];

const report = makeEvent({
  type: EVENT.reportSubmitted,
  by: EDDA,
  entity: entityId("nt-report"),
  lamport: 3,
  visibility: "role:warden+participants",
  fields: reportFields("Invented need"),
});

/** A Keep that serves `served` from the cursor, whatever the reader may read. */
function keepServing(served: SignedEvent[]): KeepTransport {
  return {
    keep: "test",
    persona: DARA.publicKey,
    push: async (events) =>
      events.map((event) => ({ id: event.id, status: "accepted" as const })),
    pull: async (_scope, cursor) => ({
      events: served.slice(cursor === null ? 0 : Number(cursor)),
      cursor: String(served.length),
      more: false,
      lineage: "a",
    }),
  };
}

test("a first pull raises nothing; later events raise once; reads are kept", async () => {
  const served = [...founded];
  const transport = keepServing(served);
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  await store.sync(transport, [CIRCLE]);
  const notices = store.notices();
  expect(notices.list(CIRCLE, DARA.publicKey)).toEqual([]);
  served.push(report, grant("steward", "steward", 4));
  await store.sync(transport, [CIRCLE]);
  const raised = notices.list(CIRCLE, DARA.publicKey);
  expect(raised.map((n) => [n.type, n.read]).sort()).toEqual([
    ["report_new", false],
    ["role", false],
  ]);
  notices.markRead(raised.map((n) => n.key));
  await store.sync(transport, [CIRCLE]);
  const again = notices.list(CIRCLE, DARA.publicKey);
  expect(again.map((n) => n.key).sort()).toEqual(
    raised.map((n) => n.key).sort(),
  );
  expect(again.every((n) => n.read)).toBe(true);
  expect(notices.list(CIRCLE, EDDA.publicKey)).toEqual([]);
});

test("an admission the device asked for is raised from its first pull (ADR-030)", async () => {
  const asked = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  asked.record(namedMember(DARA));
  await asked.sync(keepServing([...founded]), [CIRCLE]);
  const raised = asked.notices().list(CIRCLE, DARA.publicKey);
  expect(raised.map((n) => n.type)).toEqual(["membership"]);
  expect(asked.notices().list(CIRCLE, EDDA.publicKey)).toEqual([]);
  // A second device of the same member never asked: its first pull stays quiet.
  const second = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  await second.sync(keepServing([...founded]), [CIRCLE]);
  expect(second.notices().list(CIRCLE, DARA.publicKey)).toEqual([]);
});
