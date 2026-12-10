// The two personas of one account: each has its own coat of arms, availability and
// exchange with the Keep, and nothing of one names the other (REQ-034, REQ-070).
import {
  derivePersonaKeys,
  generateRootSecret,
  personaScopeOf,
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

test("each availability change is one event for Marshals only, on the same profile", async () => {
  const { accounts, events } = service();
  await accounts.create(generateRootSecret());
  await accounts.saveFirstProfile("masked", INPUT);

  await accounts.changeAvailability("masked", { kind: "now", isOn: true });
  await accounts.changeAvailability("masked", {
    kind: "away",
    until: "2027-02-01",
  });
  const week = { ...EMPTY_WEEK, sat: ["morning"] } as const;
  const account = await accounts.changeAvailability("masked", {
    kind: "week",
    week,
  });

  const since = new Date(NOW).toISOString();
  expect(account.masked.availability).toEqual({
    nowSince: since,
    awayUntil: "2027-02-01",
    week,
  });
  // The coat of arms is untouched by fields it does not know.
  expect(account.masked.profile?.crafts).toEqual([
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

  await accounts.changeAvailability("masked", { kind: "now", isOn: true });
  expect(events).toHaveLength(4);
});

test("availability cannot be set before there is a coat of arms", async () => {
  const { accounts } = service();
  await accounts.create(generateRootSecret());
  await expect(
    accounts.changeAvailability("masked", { kind: "now", isOn: true }),
  ).rejects.toThrow(/no coat of arms/);
});

test("the named persona gets its own coat of arms, and neither persona's events name the other", async () => {
  const { accounts, events } = service();
  const rootSecret = generateRootSecret();
  const { named, masked } = derivePersonaKeys(rootSecret);
  await accounts.create(rootSecret);
  await accounts.saveFirstProfile("masked", INPUT);

  const raised = await accounts.saveFirstProfile("named", {
    alias: "Ines Marlowe",
    craft: "first-aid",
    level: "expert",
    cell: "gcwf4",
  });
  expect(raised.named.profile).toEqual({
    alias: "Ines Marlowe",
    cell: "gcwf4",
    crafts: [{ craft: "first-aid", level: "expert" }],
    languages: [],
    radius: null,
  });
  // REQ-070: the masked coat of arms is as it was.
  expect(raised.masked.profile?.alias).toBe("Wren of Larkmere");
  expect(raised.masked.profile?.crafts).toEqual([
    { craft: "carpentry", level: "capable" },
  ]);

  await accounts.changeAvailability("named", { kind: "now", isOn: true });
  const edited = await accounts.changeProfile("masked", {
    alias: "Wren of Larkmere",
    cell: "gcwf1",
    crafts: [{ craft: "carpentry", level: "expert" }],
    languages: [],
    radius: null,
  });
  expect(edited.named.profile).toEqual(raised.named.profile);
  expect(edited.named.availability.nowSince).not.toBeNull();
  expect(edited.masked.availability.nowSince).toBeNull();

  expect(events).toHaveLength(4);
  const byNamed = events.filter((e) => e.header.author === named.publicKey);
  const byMasked = events.filter((e) => e.header.author === masked.publicKey);
  expect(byNamed).toHaveLength(2);
  expect(byMasked).toHaveLength(2);
  for (const event of events) expect(verifyEvent(event).status).toBe("valid");
  // REQ-034: own scope, own clock, own entity, own chain; the other key appears nowhere.
  expect(byNamed.map((e) => e.header.scope)).toEqual(
    byNamed.map(() => personaScopeOf(named.publicKey)),
  );
  expect(byNamed.map((e) => e.header.lamport)).toEqual([1, 2]);
  expect(byNamed[0]?.header.parents).toEqual([]);
  expect(byNamed[0]?.header.entity).not.toBe(byMasked[0]?.header.entity);
  expect(byNamed[0]?.payload?.fields).toEqual({
    name: "Ines Marlowe",
    area: "gcwf4",
    "craft:first-aid": "expert",
  });
  expect(JSON.stringify(byNamed)).not.toContain(masked.publicKey);
  expect(JSON.stringify(byMasked)).not.toContain(named.publicKey);
});

test("each persona says its own hello for its own scope; no request names both", async () => {
  const { accounts, syncs } = service();
  const rootSecret = generateRootSecret();
  const { named, masked } = derivePersonaKeys(rootSecret);
  await accounts.create(rootSecret);
  await accounts.saveFirstProfile("masked", INPUT);

  const { summary, account } = await accounts.sync(true);
  expect(summary.failed).toBeNull();
  expect(account.masked.profile?.alias).toBe("Wren of Larkmere");
  expect(syncs).toEqual([
    {
      keep: KEEP_URL,
      persona: masked.publicKey,
      // The Order's scope (the craft list) is public to members and read once.
      scopes: [personaScopeOf(masked.publicKey), "order"],
      circles: [],
      left: [],
      isRetry: true,
    },
    {
      keep: KEEP_URL,
      persona: named.publicKey,
      scopes: [personaScopeOf(named.publicKey)],
      circles: [],
      left: [],
      isRetry: true,
    },
  ]);
  expect(JSON.stringify(syncs[0])).not.toContain(named.publicKey);
  expect(JSON.stringify(syncs[1])).not.toContain(masked.publicKey);
});
