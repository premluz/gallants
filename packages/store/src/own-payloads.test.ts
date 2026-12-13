// ADR-034, decision 1: the device lists the persona's own events that still carry a
// payload and go with the account, and nothing another member signed.
import { EVENT } from "@gallants/protocol";
import {
  CATO,
  CIRCLE,
  DARA,
  entityId,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { LocalStore } from "./store.ts";
import { openMemoryDriver } from "./wasm-driver.ts";

const post = (by: typeof DARA, label: string, lamport: number) =>
  makeEvent({
    type: EVENT.postPublished,
    by,
    entity: entityId(label),
    lamport,
    fields: { kind: "member", body: "Invented words", media: [] },
  });

test("own personal payloads are listed until they are redacted", async () => {
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  const first = post(DARA, "own-first", 4);
  const second = post(DARA, "own-second", 5);
  const vouch = makeEvent({
    type: EVENT.vouchGiven,
    by: DARA,
    entity: entityId("own-vouch"),
    lamport: 6,
    fields: { member: CATO.publicKey },
  });
  for (const event of [first, second, post(CATO, "another", 4), vouch]) {
    store.record(event);
  }
  expect(store.ownPayloads(DARA.publicKey)).toEqual([
    { scope: CIRCLE, id: first.id },
    { scope: CIRCLE, id: second.id },
  ]);
  store.record(
    makeEvent({
      type: EVENT.redacted,
      by: DARA,
      entity: entityId("own-redaction"),
      lamport: 7,
      fields: { target: first.id, reason: "deleted" },
    }),
  );
  expect(store.ownPayloads(DARA.publicKey)).toEqual([
    { scope: CIRCLE, id: second.id },
  ]);
});
