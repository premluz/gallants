// A cursor belongs to the persona it was pulled for (ADR-025, decision 1): the Keep
// filters each page by its reader, so another persona starts the scope over.
import { CATO, DARA, ROOT } from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { LocalStore } from "./store.ts";
import { openMemoryDriver } from "./wasm-driver.ts";
import type { KeepTransport } from "./wire.ts";

const SCOPE = "order";

function reader(persona: string, asked: (string | null)[]): KeepTransport {
  return {
    keep: "test",
    persona,
    push: async () => [],
    pull: async (_scope, cursor) => {
      asked.push(cursor);
      return {
        events: [],
        cursor: `${persona}-page`,
        more: false,
        lineage: "a",
      };
    },
  };
}

test("a scope pulled by another persona starts over; its own reader goes on", async () => {
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  const asked: (string | null)[] = [];
  await store.sync(reader(DARA.publicKey, asked), [], [SCOPE]);
  await store.sync(reader(DARA.publicKey, asked), [], [SCOPE]);
  await store.sync(reader(CATO.publicKey, asked), [], [SCOPE]);
  await store.sync(reader(CATO.publicKey, asked), [], [SCOPE]);
  expect(asked).toEqual([
    null,
    `${DARA.publicKey}-page`,
    null,
    `${CATO.publicKey}-page`,
  ]);
});
