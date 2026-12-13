// ADR-034, decisions 1 to 6, on the device: deleting an account redacts the member's
// own words in every scope, leaves each Circle, and wipes the device only once the
// Keep has accepted everything and holds no push registration or bundle of it.
import {
  DEPARTURE_REASON,
  derivePersonaKeys,
  EVENT,
  erasureOf,
  generateRootSecret,
  personaScopeOf,
  verifyEvent,
} from "@gallants/protocol";
import { expect, test } from "vitest";
import { createAccountDeletion } from "./accountDeletion.ts";
import { KEEP_URL, service } from "./testing/fakes.ts";

const INPUT = {
  alias: "Wren of Larkmere",
  craft: "carpentry",
  level: "capable",
  cell: "gcwf1",
} as const;

async function departing() {
  const device = service();
  const rootSecret = generateRootSecret();
  await device.accounts.create(rootSecret);
  await device.accounts.saveFirstProfile("masked", INPUT);
  const circle = await device.circles.found({
    kind: "chapter",
    name: "Chapter of Larkmere",
    description: "Invented Chapter",
    join: "request",
    coFounders: [],
  });
  const keep = { owed: 0, failed: null as string | null, isReachable: true };
  const done: string[] = [];
  /** The Circles each sync was asked to push to, and those it was told not to read. */
  const asked: string[][] = [];
  const report = () => ({
    pushed: 0,
    pulled: 0,
    waiting: keep.owed,
    failed: keep.failed,
  });
  let isMarked = false;
  const client = await device.shared.store();
  const deletion = createAccountDeletion({
    ...device.shared,
    store: async () => ({
      ...client,
      sync: async (request) => {
        asked.push(request.circles, request.left);
        return report();
      },
      wipe: async () => {
        done.push("store");
        await client.wipe();
      },
    }),
    keepUrl: KEEP_URL,
    mark: {
      isSet: () => isMarked,
      set: () => {
        isMarked = true;
      },
    },
    forgetPush: async () => {
      if (!keep.isReachable) throw new TypeError("Keep out of reach");
      done.push("push");
    },
    forgetBundles: async () => {
      done.push("bundles");
    },
    wipeDevice: async () => {
      done.push("device");
    },
  });
  const keys = derivePersonaKeys(rootSecret);
  return { device, deletion, keys, circle, keep, done, asked };
}

test("starting redacts the member's own words and leaves each Circle, offline", async () => {
  const { device, deletion, keys, circle } = await departing();
  const [profile] = device.events;
  const before = device.events.length;
  expect(deletion.isUnderWay()).toBe(false);
  await deletion.start();
  expect(deletion.isUnderWay()).toBe(true);
  expect(device.syncs).toEqual([]);

  const written = device.events.slice(before);
  expect(written.map(({ header }) => [header.type, header.scope])).toEqual([
    [EVENT.membershipLeft, circle],
    [EVENT.redacted, personaScopeOf(keys.masked.publicKey)],
  ]);
  const [leaving, redaction] = written;
  expect(leaving?.header.author).toBe(keys.named.publicKey);
  expect(redaction?.header.author).toBe(keys.masked.publicKey);
  expect(redaction && erasureOf(redaction)?.target).toBe(profile?.id);
  expect(JSON.stringify(redaction?.payload)).toContain(DEPARTURE_REASON);
  for (const event of written) {
    expect(verifyEvent(event).status).toBe("valid");
  }
  const store = await device.shared.store();
  expect(await store.ownPayloads(keys.masked.publicKey)).toEqual([]);

  // Started twice, nothing is signed twice.
  await deletion.start();
  expect(device.events).toHaveLength(before + written.length);
});

test("the device waits until the Keep has everything, then wipes", async () => {
  const { device, deletion, keep, done, asked, circle } = await departing();
  await deletion.start();

  keep.owed = 2;
  keep.failed = "Keep out of reach";
  expect(await deletion.finish()).toEqual({
    isDone: false,
    waiting: 2,
    reason: "Keep out of reach",
  });
  // The Circle no Seneschal recognized is sent to all the same, and not read again.
  expect(asked).toEqual([[], [], [circle], [circle]]);
  keep.failed = null;
  expect(await deletion.finish()).toMatchObject({ isDone: false, waiting: 2 });

  keep.owed = 0;
  keep.isReachable = false;
  expect(await deletion.finish()).toEqual({
    isDone: false,
    waiting: 0,
    reason: "Keep out of reach",
  });
  expect(done).toEqual([]);
  expect(device.events.length).toBeGreaterThan(0);

  keep.isReachable = true;
  expect(await deletion.finish()).toEqual({ isDone: true });
  expect(done).toEqual(["push", "bundles", "store", "device"]);
  expect(device.events).toHaveLength(0);
});
