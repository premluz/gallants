import {
  derivePersonaKeys,
  generateRootSecret,
  personaScopeOf,
  recoveryPhraseOf,
  rootSecretFromPhrase,
  verifyEvent,
} from "@gallants/protocol";
import { expect, test } from "vitest";
import { EMPTY_WEEK } from "./availabilityFields.ts";
import { NOW, service } from "./testing/fakes.ts";

const INPUT = {
  alias: "Wren of Larkmere",
  craft: "carpentry",
  level: "capable",
  cell: "gcwf1",
} as const;

test("a device without a root secret has no account", async () => {
  expect(await service().accounts.load()).toBeNull();
});

test("registering gives both personas and a signed first profile on the masked one", async () => {
  const { accounts, events, opens } = service();
  const rootSecret = generateRootSecret();
  const keys = derivePersonaKeys(rootSecret);

  await accounts.create(rootSecret);
  expect((await accounts.load())?.masked.profile).toBeNull();

  const account = await accounts.saveFirstProfile("masked", INPUT);
  const nothingSet = { nowSince: null, awayUntil: null, week: EMPTY_WEEK };
  expect(account).toEqual({
    masked: {
      key: keys.masked.publicKey,
      profile: {
        alias: "Wren of Larkmere",
        cell: "gcwf1",
        crafts: [{ craft: "carpentry", level: "capable" }],
        languages: [],
        radius: null,
      },
      availability: nothingSet,
    },
    named: {
      key: keys.named.publicKey,
      profile: null,
      availability: nothingSet,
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
  const original = await first.accounts.saveFirstProfile("masked", INPUT);

  const clean = service();
  await clean.accounts.create(
    rootSecretFromPhrase(recoveryPhraseOf(rootSecret)),
  );
  const restored = await clean.accounts.load();
  expect(restored?.named.key).toBe(original.named.key);
  expect(restored?.masked.key).toBe(original.masked.key);
  // History lives in the store and returns with a sync, which this device has not had.
  expect(restored?.masked.profile).toBeNull();
});

test("an edit continues the same profile: next clock value, same entity, parent named", async () => {
  const { accounts, events } = service();
  await accounts.create(generateRootSecret());
  await accounts.saveFirstProfile("masked", INPUT);

  const wanted = {
    alias: "Wren of Larkmere",
    cell: "gcwf4",
    crafts: [{ craft: "first-aid", level: "expert" }],
    languages: ["pl", "en"],
    radius: 10,
  } as const;
  const account = await accounts.changeProfile("masked", wanted);
  expect(account.masked.profile).toEqual(wanted);

  // The radius is for Marshals, so it is an event of its own (ADR-023, decision 1).
  const [first, edit, radius] = events;
  expect(events).toHaveLength(3);
  expect(radius?.header.visibility).toBe("role:marshal");
  expect(radius?.payload?.fields).toEqual({ radius: "10" });
  expect(radius?.header.parents).toEqual([edit?.id]);
  expect(edit?.header.visibility).toBe("circle");
  expect(verifyEvent(edit).status).toBe("valid");
  expect(edit?.header.lamport).toBe(2);
  expect(edit?.header.entity).toBe(first?.header.entity);
  expect(edit?.header.parents).toEqual([first?.id]);
  expect(edit?.payload?.fields).toEqual({
    area: "gcwf4",
    "craft:carpentry": "",
    "craft:first-aid": "expert",
    languages: "pl en",
  });

  await accounts.changeProfile("masked", wanted);
  expect(events).toHaveLength(3);
});

test("a second account on the same device is refused", async () => {
  const { accounts } = service();
  await accounts.create(generateRootSecret());
  await expect(accounts.create(generateRootSecret())).rejects.toThrow(
    /already holds/,
  );
});
