import { EVENT } from "@gallants/protocol";
import {
  ALDA,
  DARA,
  entityId,
  makeEvent,
  personaScope,
  ROOT,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { openStoreClient } from "./storeClient.ts";

function freshFile(): string {
  return `/store-test-${crypto.randomUUID()}.sqlite3`;
}

function profileEvent(lamport: number, fields: Record<string, string>) {
  return makeEvent({
    type: EVENT.profileSet,
    by: DARA,
    scope: personaScope(DARA),
    entity: entityId("dara-profile"),
    lamport,
    fields: { fields },
  });
}

test("a recorded profile is read back, and again after the store reopens", async () => {
  const options = { filename: freshFile(), root: ROOT.publicKey };
  const scope = personaScope(DARA);

  const first = await openStoreClient(options);
  expect(await first.profile(scope, DARA.publicKey)).toBeNull();
  await first.record(profileEvent(1, { alias: "Dara of Larkmere" }));
  await first.record(profileEvent(2, { craft: "Carpentry" }));
  expect(await first.profile(scope, ALDA.publicKey)).toBeNull();
  await first.close();

  const second = await openStoreClient(options);
  expect(await second.profile(scope, DARA.publicKey)).toEqual({
    fields: { alias: "Dara of Larkmere", craft: "Carpentry" },
    removed: false,
  });
  await second.close();
});

test("a malformed event is refused and the store keeps working", async () => {
  const store = await openStoreClient({
    filename: freshFile(),
    root: ROOT.publicKey,
  });
  const event = profileEvent(1, { alias: "Dara of Larkmere" });
  const broken = { ...event, sig: "not-a-signature" };
  await expect(store.record(broken)).rejects.toThrow(/malformed "record"/);
  await store.record(event);
  expect(
    await store.profile(personaScope(DARA), DARA.publicKey),
  ).not.toBeNull();
  await store.close();
});
