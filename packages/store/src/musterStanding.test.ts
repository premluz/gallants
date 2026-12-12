// Q-035 (ADR-027) with a hand-made Keep: a member who may have gained a Muster place
// pulls the Circle's scope again from the start, so a place kept for attendees and
// passed while they held none reaches them.
import { EVENT, type KeyPair } from "@gallants/protocol";
import {
  admitted,
  CIRCLE,
  DARA,
  EDDA,
  entityId,
  makeEvent,
  namedMember,
  ROOT,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { LocalStore } from "./store.ts";
import { openMemoryDriver } from "./wasm-driver.ts";
import type { KeepTransport } from "./wire.ts";

const MUSTER = entityId("ms-muster");
const OTHER = entityId("ms-other");

const answer = (by: KeyPair, entity: string, given: string, lamport: number) =>
  makeEvent({
    type: EVENT.musterAnswered,
    by,
    entity,
    lamport,
    fields: { answer: given },
  });

/** A Keep that accepts every push and serves `served` whole. */
function keepServing(served: ReturnType<typeof answer>[]) {
  const fromStart: number[] = [];
  const transport: KeepTransport = {
    keep: "test",
    persona: DARA.publicKey,
    push: async (events) =>
      events.map((event) => ({ id: event.id, status: "accepted" as const })),
    pull: async (_scope, cursor) => {
      if (cursor === null) fromStart.push(served.length);
      return {
        events: served.slice(cursor === null ? 0 : Number(cursor)),
        cursor: String(served.length),
        more: false,
        lineage: "a",
      };
    },
  };
  return { transport, fromStart };
}

async function memberStore() {
  const served = [namedMember(DARA), admitted(DARA)];
  const keep = keepServing(served);
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  // The admission names Dara, so the first sync already reads the scope twice.
  await store.sync(keep.transport, [CIRCLE]);
  expect(keep.fromStart).toHaveLength(2);
  return { ...keep, served, store };
}

test("an own going answer, once accepted, starts the scope's pull over", async () => {
  const { transport, fromStart, store } = await memberStore();
  store.record(answer(DARA, MUSTER, "maybe", 3));
  await store.sync(transport, [CIRCLE]);
  expect(fromStart).toHaveLength(2);
  store.record(answer(DARA, MUSTER, "going", 4));
  const report = await store.sync(transport, [CIRCLE]);
  expect(report.failed).toBeNull();
  expect(fromStart).toHaveLength(3);
  await store.sync(transport, [CIRCLE]);
  expect(fromStart).toHaveLength(3);
});

test("another's answer restarts the pull only on a Muster this persona goes to", async () => {
  const { transport, fromStart, served, store } = await memberStore();
  store.record(answer(DARA, MUSTER, "going", 3));
  await store.sync(transport, [CIRCLE]);
  expect(fromStart).toHaveLength(3);
  served.push(answer(EDDA, OTHER, "going", 4));
  await store.sync(transport, [CIRCLE]);
  expect(fromStart).toHaveLength(3);
  // Edda's "not going" may free a place, and Edda's "going" may take one first.
  served.push(answer(EDDA, MUSTER, "going", 5));
  await store.sync(transport, [CIRCLE]);
  expect(fromStart).toHaveLength(4);
  expect(store.countEntity(MUSTER)).toBe(2);
});
