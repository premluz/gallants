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
import { KEEP_URL, NOW, service } from "./testing/fakes.ts";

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
    availability: { nowSince: null, awayUntil: null, week: EMPTY_WEEK },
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

test("an edit continues the same profile: next clock value, same entity, parent named", async () => {
  const { accounts, events } = service();
  await accounts.create(generateRootSecret());
  await accounts.saveFirstProfile(INPUT);

  const wanted = {
    alias: "Wren of Larkmere",
    cell: "gcwf4",
    crafts: [{ craft: "first-aid", level: "expert" }],
  } as const;
  const account = await accounts.changeProfile(wanted);
  expect(account.profile).toEqual(wanted);

  const [first, edit] = events;
  expect(events).toHaveLength(2);
  expect(verifyEvent(edit).status).toBe("valid");
  expect(edit?.header.lamport).toBe(2);
  expect(edit?.header.entity).toBe(first?.header.entity);
  expect(edit?.header.parents).toEqual([first?.id]);
  expect(edit?.payload?.fields).toEqual({
    area: "gcwf4",
    "craft:carpentry": "",
    "craft:first-aid": "expert",
  });

  await accounts.changeProfile(wanted);
  expect(events).toHaveLength(2);
});

test("each availability change is one event for Marshals only, on the same profile", async () => {
  const { accounts, events } = service();
  await accounts.create(generateRootSecret());
  await accounts.saveFirstProfile(INPUT);

  await accounts.changeAvailability({ kind: "now", isOn: true });
  await accounts.changeAvailability({ kind: "away", until: "2027-02-01" });
  const week = { ...EMPTY_WEEK, sat: ["morning"] } as const;
  const account = await accounts.changeAvailability({ kind: "week", week });

  const since = new Date(NOW).toISOString();
  expect(account.availability).toEqual({
    nowSince: since,
    awayUntil: "2027-02-01",
    week,
  });
  // The coat of arms is untouched by fields it does not know.
  expect(account.profile?.crafts).toEqual([
    { craft: "carpentry", level: "capable" },
  ]);

  const [first, now, away, pattern] = events;
  expect(events).toHaveLength(4);
  expect(first?.header.visibility).toBe("circle");
  expect(now?.payload?.fields).toEqual({ "availability:now": since });
  expect(away?.payload?.fields).toEqual({
    "availability:away_until": "2027-02-01",
  });
  expect(pattern?.payload?.fields).toEqual({ "availability:sat": "morning" });
  for (const [index, event] of [now, away, pattern].entries()) {
    expect(verifyEvent(event).status).toBe("valid");
    expect(event?.header.visibility).toBe("role:marshal");
    expect(event?.header.entity).toBe(first?.header.entity);
    expect(event?.header.parents).toEqual([events[index]?.id]);
  }

  await accounts.changeAvailability({ kind: "now", isOn: true });
  expect(events).toHaveLength(4);
});

test("availability cannot be set before there is a coat of arms", async () => {
  const { accounts } = service();
  await accounts.create(generateRootSecret());
  await expect(
    accounts.changeAvailability({ kind: "now", isOn: true }),
  ).rejects.toThrow(/no coat of arms/);
});

test("sync says hello as the masked persona, for its own scope only", async () => {
  const { accounts, syncs } = service();
  const rootSecret = generateRootSecret();
  const { named, masked } = derivePersonaKeys(rootSecret);
  await accounts.create(rootSecret);
  await accounts.saveFirstProfile(INPUT);

  const { summary, account } = await accounts.sync(true);
  expect(summary.failed).toBeNull();
  expect(account.profile?.alias).toBe("Wren of Larkmere");
  expect(syncs).toEqual([
    {
      keep: KEEP_URL,
      persona: masked.publicKey,
      scopes: [personaScopeOf(masked.publicKey)],
      isRetry: true,
    },
  ]);
  expect(JSON.stringify(syncs)).not.toContain(named.publicKey);
});

test("a second account on the same device is refused", async () => {
  const { accounts } = service();
  await accounts.create(generateRootSecret());
  await expect(accounts.create(generateRootSecret())).rejects.toThrow(
    /already holds/,
  );
});
