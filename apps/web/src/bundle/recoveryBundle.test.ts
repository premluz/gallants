import { type LocalKeep, startLocalKeep } from "@gallants/keep/testing";
import { deriveBundleKeys } from "@gallants/protocol";
import { ROOT } from "@gallants/protocol/testing";
import { afterEach, expect, test } from "vitest";
import { NOW } from "../account/testing/fakes.ts";
import type {
  RootSecretVault,
  SealedRecord,
} from "../platform/rootSecretVault.ts";
import { parseBundleRecord } from "./bundleRecord.ts";
import {
  bundleInputProblems,
  createRecoveryBundles,
} from "./recoveryBundle.ts";

const ROOT_SECRET = "77".repeat(32);
const FIRST = {
  passphrase: "copper kettle north meadow",
  recoveryName: "Wren",
};
const SECOND = { ...FIRST, passphrase: "violet anchor quiet harbour" };
const ignore = () => undefined;
const keeps: LocalKeep[] = [];
// Every write and delete must be newer than the last at the Keep.
let clock = NOW;
afterEach(() => {
  for (const keep of keeps.splice(0)) keep.close();
});

const vaultHolding = (secret: string | null): RootSecretVault => ({
  hasSecret: async () => secret !== null,
  seal: async () => {
    throw new Error("not used here");
  },
  open: async () => {
    if (secret === null) throw new Error("holds no root secret");
    return secret;
  },
});

function memoryRecord(): SealedRecord & { text(): string | null } {
  let text: string | null = null;
  return {
    text: () => text,
    read: async () => text,
    write: async (written) => {
      text = written;
    },
  };
}

/** A device on `keepUrl`; while `isCut()` its deletes fail as a dropped network does. */
function device(
  keepUrl: string,
  secret: string | null,
  isCut: () => boolean = () => false,
) {
  const record = memoryRecord();
  const bundles = createRecoveryBundles({
    vault: vaultHolding(secret),
    record,
    keepUrl,
    now: () => ++clock,
    derive: deriveBundleKeys,
    fetch: async (input, init) => {
      if (isCut() && String(input).endsWith("/bundle/delete")) {
        throw new TypeError("Failed to fetch");
      }
      return fetch(input, init);
    },
  });
  return { bundles, record };
}

async function freshKeep(): Promise<string> {
  const keep = await startLocalKeep(ROOT.publicKey);
  keeps.push(keep);
  return keep.url;
}

test("a bundle stored from one device is recovered on a clean one with the same passphrase and name", async () => {
  const url = await freshKeep();
  const progress: number[] = [];
  await device(url, ROOT_SECRET).bundles.store(FIRST, (share) =>
    progress.push(share),
  );
  expect(progress.at(-1)).toBe(1);

  const clean = device(url, null).bundles;
  const found = await clean.recover(
    { ...FIRST, recoveryName: " wren " },
    ignore,
  );
  expect(found?.rootSecret).toBe(ROOT_SECRET);
  expect(
    await clean.recover(
      { ...FIRST, passphrase: "copper kettle north" },
      ignore,
    ),
  ).toBeNull();
  expect(
    await clean.recover({ ...FIRST, recoveryName: "Ines" }, ignore),
  ).toBeNull();
});

test("a new passphrase deletes the bundle it replaces; storing the same one again deletes nothing", async () => {
  const url = await freshKeep();
  const { bundles, record } = device(url, ROOT_SECRET);
  await bundles.store(FIRST, ignore);
  expect(await bundles.store(FIRST, ignore)).toEqual({ retiredLeft: 0 });
  expect(await bundles.store(SECOND, ignore)).toEqual({ retiredLeft: 0 });

  const clean = device(url, null).bundles;
  expect(await clean.recover(FIRST, ignore)).toBeNull();
  expect((await clean.recover(SECOND, ignore))?.rootSecret).toBe(ROOT_SECRET);
  const known = parseBundleRecord(record.text());
  expect(known.retired).toEqual([]);
  expect(known.current?.locator).toBe(
    (await deriveBundleKeys(SECOND.passphrase, SECOND.recoveryName, ignore))
      .locator,
  );
});

test("a delete the Keep never got stays retired and is sent with the next store", async () => {
  const url = await freshKeep();
  let isCut = false;
  const { bundles, record } = device(url, ROOT_SECRET, () => isCut);
  await bundles.store(FIRST, ignore);
  isCut = true;
  expect(await bundles.store(SECOND, ignore)).toEqual({ retiredLeft: 1 });
  expect(parseBundleRecord(record.text()).retired).toHaveLength(1);
  const clean = device(url, null).bundles;
  expect(await clean.recover(FIRST, ignore)).not.toBeNull();

  isCut = false;
  expect(await bundles.store(SECOND, ignore)).toEqual({ retiredLeft: 0 });
  expect(await clean.recover(FIRST, ignore)).toBeNull();
});

test("a delete still owed is sent by the retry after a sync, and nothing is sent when none is owed", async () => {
  const url = await freshKeep();
  let isCut = false;
  const { bundles, record } = device(url, ROOT_SECRET, () => isCut);
  expect(await bundles.retryRetired()).toBe(0);
  expect(record.text()).toBeNull();
  await bundles.store(FIRST, ignore);
  isCut = true;
  await bundles.store(SECOND, ignore);
  expect(await bundles.retryRetired()).toBe(1);
  const clean = device(url, null).bundles;
  expect(await clean.recover(FIRST, ignore)).not.toBeNull();

  isCut = false;
  expect(await bundles.retryRetired()).toBe(0);
  expect(parseBundleRecord(record.text()).retired).toEqual([]);
  expect(await clean.recover(FIRST, ignore)).toBeNull();
  expect(await clean.recover(SECOND, ignore)).not.toBeNull();
});

test("a device restored from a bundle retires that bundle when it stores a new one", async () => {
  const url = await freshKeep();
  await device(url, ROOT_SECRET).bundles.store(FIRST, ignore);
  const restored = device(url, ROOT_SECRET).bundles;
  const found = await restored.recover(FIRST, ignore);
  if (found === null) throw new Error("the bundle was not found");
  await restored.adopt(found.keys);
  await restored.store(SECOND, ignore);
  expect(await restored.recover(FIRST, ignore)).toBeNull();
});

test("a short passphrase or a missing name is refused before anything is derived", async () => {
  const short = { passphrase: "too short", recoveryName: " " };
  expect(bundleInputProblems(short)).toEqual({
    isNameMissing: true,
    isPassphraseShort: true,
  });
  expect(bundleInputProblems(FIRST)).toEqual({
    isNameMissing: false,
    isPassphraseShort: false,
  });
  await expect(
    device("http://127.0.0.1:9", ROOT_SECRET).bundles.store(short, ignore),
  ).rejects.toThrow(/12 characters/);
});

test("a Keep that cannot be reached fails loudly instead of finding nothing", async () => {
  const offline = device("http://127.0.0.1:9", null).bundles;
  await expect(offline.recover(FIRST, ignore)).rejects.toThrow();
});
