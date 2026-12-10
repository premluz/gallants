import {
  derivePersonaKeys,
  EVENT,
  generateRootSecret,
} from "@gallants/protocol";
import {
  ALDA,
  DARA,
  entityId,
  makeEvent,
  personaScope,
  ROOT,
} from "@gallants/protocol/testing";
import { expect, inject, test } from "vitest";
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

// The Keep is shared by every browser these tests run in, so each test that syncs
// makes its own persona: nothing another run pushed is in its scope.
function newcomer() {
  const identity = derivePersonaKeys(generateRootSecret()).masked;
  const scope = personaScope(identity);
  const event = (lamport: number, fields: Record<string, string>) =>
    makeEvent({
      type: EVENT.profileSet,
      by: identity,
      scope,
      entity: entityId("newcomer-profile"),
      lamport,
      fields: { fields },
    });
  const sync = (keep: string, isRetry = false) => ({
    keep,
    identity,
    scopes: [scope],
    circles: [],
    left: [],
    isRetry,
  });
  return { identity, scope, event, sync };
}

test("a profile pushed from one device is pulled by a clean one with the same keys", async () => {
  const keep = inject("keepUrl");
  const root = ROOT.publicKey;
  const { identity, scope, event, sync } = newcomer();

  const first = await openStoreClient({ filename: freshFile(), root });
  await first.record(event(1, { alias: "Dara of Larkmere" }));
  expect(await first.sync(sync(keep))).toEqual({
    pushed: 1,
    pulled: 0,
    waiting: 0,
    failed: null,
  });
  await first.close();

  const clean = await openStoreClient({ filename: freshFile(), root });
  expect(await clean.profile(scope, identity.publicKey)).toBeNull();
  expect(await clean.sync(sync(keep))).toEqual({
    pushed: 0,
    pulled: 1,
    waiting: 0,
    failed: null,
  });
  expect(await clean.profile(scope, identity.publicKey)).toEqual({
    fields: { alias: "Dara of Larkmere" },
    removed: false,
  });
  await clean.close();
});

test("an unreachable Keep is reported, the event waits, and a retry sends it", async () => {
  const store = await openStoreClient({
    filename: freshFile(),
    root: ROOT.publicKey,
  });
  const { event, sync } = newcomer();
  await store.record(event(1, { alias: "Dara of Larkmere" }));
  // Port 9 (discard) is closed on a test machine.
  const down = await store.sync(sync("http://127.0.0.1:9"));
  expect(down).toMatchObject({ pushed: 0, waiting: 1 });
  expect(down.failed).not.toBeNull();

  const keep = inject("keepUrl");
  // Not due yet: the outbox backs off after a failure.
  expect(await store.sync(sync(keep))).toMatchObject({ pushed: 0, waiting: 1 });
  expect(await store.sync(sync(keep, true))).toMatchObject({
    pushed: 1,
    waiting: 0,
    failed: null,
  });
  await store.close();
});
