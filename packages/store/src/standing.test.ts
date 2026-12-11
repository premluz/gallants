// ADR-023, decision 16, with a hand-made Keep: a revocation that does not stand costs
// one more pull and deletes nothing. The real Keep's side is apps/keep/standing.test.ts.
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

const REPORT = entityId("st-report");
const grant = makeEvent({
  type: EVENT.roleGranted,
  by: ROOT,
  entity: entityId("st-grant"),
  lamport: 2,
  fields: { grantee: DARA.publicKey, role: "warden" },
});
const held: SignedEvent[] = [
  namedMember(DARA),
  namedMember(EDDA),
  grant,
  makeEvent({
    type: EVENT.reportSubmitted,
    by: EDDA,
    entity: REPORT,
    lamport: 3,
    visibility: "role:warden+participants",
    fields: reportFields("Invented need"),
  }),
];
/** Edda holds no role, so this ends nothing. */
const MAX_PULLS = 8;
const forged = makeEvent({
  type: EVENT.roleRevoked,
  by: EDDA,
  entity: grant.header.entity,
  lamport: 4,
});

/** A Keep that serves `served` whole, whatever the reader may read. */
function keepServing(served: readonly SignedEvent[]) {
  const fromStart: number[] = [];
  const transport: KeepTransport = {
    keep: "test",
    persona: DARA.publicKey,
    push: async () => [],
    pull: async (_scope, cursor) => {
      const from = cursor === null ? 0 : Number(cursor);
      if (cursor === null) fromStart.push(served.length);
      if (fromStart.length > MAX_PULLS) throw new Error("the pull never ends");
      return {
        events: served.slice(from),
        cursor: String(served.length),
        more: false,
        lineage: "a",
      };
    },
  };
  return { transport, fromStart };
}

test("a revocation that does not stand restarts the pull and deletes nothing", async () => {
  const served = [...held, admitted(DARA), admitted(EDDA)];
  const { transport, fromStart } = keepServing(served);
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  await store.sync(transport, [CIRCLE]);
  // The grant names this persona, so the first sync already read the scope twice.
  expect(fromStart).toHaveLength(2);
  served.push(forged);
  const report = await store.sync(transport, [CIRCLE]);
  expect(report.failed).toBeNull();
  expect(fromStart).toHaveLength(3);
  expect(store.countEntity(REPORT)).toBe(1);
  expect(store.countEvents(CIRCLE)).toBe(served.length);
});

test("a Keep serving what the device may not read costs one restart, not a loop", async () => {
  // Dara only asked to join, so the Circle's events are not Dara's to read.
  const served = [...held, forged];
  const { transport, fromStart } = keepServing(served);
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  // What it deleted came back in the second pull and is held, so no sync restarts.
  for (const _sync of [1, 2, 3]) {
    const report = await store.sync(transport, [CIRCLE]);
    expect(report.failed).toBeNull();
    expect(fromStart).toHaveLength(2);
  }
  expect(store.countEvents(CIRCLE)).toBe(served.length);
});

const agreed = (label: string, lamport: number) =>
  makeEvent({
    type: EVENT.assistAgreed,
    by: ROOT,
    entity: entityId(`st-assist-${label}`),
    lamport,
    fields: { chapter: EDDA.publicKey },
  });

test("an agreement to assist restarts the pull of one who never joined the scope", async () => {
  // Decision 15: Dara, a Marshal elsewhere, is lent this scope's roster.
  const served = [namedMember(EDDA), admitted(EDDA), agreed("first", 2)];
  const { transport, fromStart } = keepServing(served);
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  await store.sync(transport, [CIRCLE]);
  expect(fromStart).toHaveLength(2);
  expect(store.scopesHolding(EVENT.assistAgreed)).toEqual([CIRCLE]);
  await store.sync(transport, [CIRCLE]);
  expect(fromStart).toHaveLength(2);
  served.push(agreed("renewed", 3));
  await store.sync(transport, [CIRCLE]);
  expect(fromStart).toHaveLength(3);
  expect(store.countEvents(CIRCLE)).toBe(served.length);
});

test("an agreement restarts nothing for a persona who joined the scope", async () => {
  const { transport, fromStart } = keepServing([
    namedMember(DARA),
    agreed("first", 2),
  ]);
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  await store.sync(transport, [CIRCLE]);
  expect(fromStart).toHaveLength(1);
});
