// A Report passed on is pushed to a Chapter its Warden never joined (ADR-022, decision
// 7), and only by the persona that signed it (REQ-034). Everyone here is invented.
import { circleScopeOf, EVENT } from "@gallants/protocol";
import {
  BRAN,
  CIRCLE,
  DARA,
  EDDA,
  entityId,
  makeEvent,
  ROOT,
  reportFields,
} from "@gallants/protocol/testing";
import { type KeepTransport, LocalStore } from "@gallants/store";
import { openMemoryDriver } from "@gallants/store/wasm";
import { expect, test } from "vitest";
import { pushScopesOf } from "./pushScopes.ts";

const RECEIVING = circleScopeOf(EDDA.publicKey);

test("the copy's Chapter is pushed to until the Keep has the copy", async () => {
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  store.record(
    makeEvent({
      type: EVENT.reportSubmitted,
      by: BRAN,
      scope: RECEIVING,
      entity: entityId("passed-on-copy"),
      lamport: 1,
      fields: {
        fields: reportFields("An invented need"),
        origin: `${CIRCLE}#${entityId("original")}`,
        reporter: DARA.publicKey,
      },
    }),
  );
  expect(pushScopesOf(store, BRAN.publicKey, [CIRCLE])).toEqual([
    CIRCLE,
    RECEIVING,
  ]);
  // Another persona of the same device does not carry it.
  expect(pushScopesOf(store, DARA.publicKey, [CIRCLE])).toEqual([CIRCLE]);

  const pushed: string[] = [];
  const transport: KeepTransport = {
    keep: "test",
    persona: BRAN.publicKey,
    push: async (events) => {
      pushed.push(...events.map((event) => event.header.scope));
      return events.map((event) => ({ id: event.id, status: "accepted" }));
    },
    pull: async () => ({ events: [], cursor: "0", more: false, lineage: "a" }),
  };
  await store.sync(transport, pushScopesOf(store, BRAN.publicKey, [CIRCLE]));
  expect(pushed).toEqual([RECEIVING]);
  expect(pushScopesOf(store, BRAN.publicKey, [CIRCLE])).toEqual([CIRCLE]);
});
