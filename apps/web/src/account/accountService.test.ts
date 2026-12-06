import {
  derivePersonaKeys,
  generateRootSecret,
  type Hex,
  personaScopeOf,
  recoveryPhraseOf,
  reduceEvents,
  rootSecretFromPhrase,
  type SignedEvent,
  verifyEvent,
} from "@gallants/protocol";
import { ROOT } from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import type { RootSecretVault } from "../platform/rootSecretVault.ts";
import type { StoreClient } from "../store/storeClient.ts";
import { createAccountService } from "./accountService.ts";

const INPUT = {
  alias: "Wren of Larkmere",
  craft: "carpentry",
  level: "capable",
  cell: "gcwf1",
} as const;
const NOW = 1_800_000_000_000;

function memoryVault(): RootSecretVault {
  let secret: Hex | null = null;
  return {
    hasSecret: async () => secret !== null,
    seal: async (rootSecret) => {
      if (secret !== null) throw new Error("already holds a root secret");
      secret = rootSecret;
    },
    open: async () => {
      if (secret === null) throw new Error("holds no root secret");
      return secret;
    },
  };
}

function memoryStore() {
  const events: SignedEvent[] = [];
  const client: StoreClient = {
    record: async (event) => {
      events.push(event);
    },
    profile: async (scope, persona) =>
      reduceEvents(
        events.filter((event) => event.header.scope === scope),
        ROOT.publicKey,
      ).profiles[persona] ?? null,
    close: async () => {},
  };
  return { client, events };
}

function service() {
  const store = memoryStore();
  let opens = 0;
  const accounts = createAccountService({
    vault: memoryVault(),
    openStore: async () => {
      opens += 1;
      return store.client;
    },
    now: () => NOW,
  });
  return { accounts, events: store.events, opens: () => opens };
}

test("a device without a root secret has no account", async () => {
  expect(await service().accounts.load()).toBeNull();
});

test("registering gives both personas and a signed first profile on the masked one", async () => {
  const { accounts, events, opens } = service();
  const rootSecret = generateRootSecret();
  const keys = derivePersonaKeys(rootSecret);

  await accounts.create(rootSecret);
  expect((await accounts.load())?.profile).toBeNull();

  const account = await accounts.saveFirstProfile(INPUT);
  expect(account).toEqual({
    named: keys.named.publicKey,
    masked: keys.masked.publicKey,
    profile: {
      alias: "Wren of Larkmere",
      cell: "gcwf1",
      crafts: [{ craft: "carpentry", level: "capable" }],
    },
  });
  expect(await accounts.load()).toEqual(account);
  expect(opens()).toBe(1);

  const [event] = events;
  expect(events).toHaveLength(1);
  expect(verifyEvent(event).status).toBe("valid");
  expect(event?.header.author).toBe(keys.masked.publicKey);
  expect(event?.header.scope).toBe(personaScopeOf(keys.masked.publicKey));
  expect(event?.header.created_at).toBe(NOW);
  expect(JSON.stringify(event)).not.toContain(keys.named.publicKey);
});

test("the recovery phrase gives a clean device the same two personas", async () => {
  const first = service();
  const rootSecret = generateRootSecret();
  await first.accounts.create(rootSecret);
  const original = await first.accounts.saveFirstProfile(INPUT);

  const clean = service();
  await clean.accounts.create(
    rootSecretFromPhrase(recoveryPhraseOf(rootSecret)),
  );
  const restored = await clean.accounts.load();
  expect(restored?.named).toBe(original.named);
  expect(restored?.masked).toBe(original.masked);
  // History lives in the store and returns with a sync, which this device has not had.
  expect(restored?.profile).toBeNull();
});

test("a second account on the same device is refused", async () => {
  const { accounts } = service();
  await accounts.create(generateRootSecret());
  await expect(accounts.create(generateRootSecret())).rejects.toThrow(
    /already holds/,
  );
});
