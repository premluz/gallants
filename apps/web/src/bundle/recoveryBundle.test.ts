import { startLocalKeep } from "@gallants/keep/testing";
import { deriveBundleKeys } from "@gallants/protocol";
import { ROOT } from "@gallants/protocol/testing";
import { afterAll, expect, test } from "vitest";
import { NOW } from "../account/testing/fakes.ts";
import type { RootSecretVault } from "../platform/rootSecretVault.ts";
import {
  bundleInputProblems,
  createRecoveryBundles,
} from "./recoveryBundle.ts";

const ROOT_SECRET = "77".repeat(32);
const INPUT = {
  passphrase: "copper kettle north meadow",
  recoveryName: "Wren",
};
const keep = await startLocalKeep(ROOT.publicKey);
afterAll(() => keep.close());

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

const bundlesOn = (secret: string | null, keepUrl = keep.url) =>
  createRecoveryBundles({
    vault: vaultHolding(secret),
    keepUrl,
    now: () => NOW,
    derive: deriveBundleKeys,
    fetch: (input, init) => fetch(input, init),
  });

test("a bundle stored from one device is recovered on a clean one with the same passphrase and name", async () => {
  const progress: number[] = [];
  await bundlesOn(ROOT_SECRET).store(INPUT, (share) => progress.push(share));
  expect(progress.at(-1)).toBe(1);

  const clean = bundlesOn(null);
  const ignore = () => undefined;
  expect(
    await clean.recover({ ...INPUT, recoveryName: " wren " }, ignore),
  ).toBe(ROOT_SECRET);
  expect(
    await clean.recover(
      { ...INPUT, passphrase: "copper kettle north" },
      ignore,
    ),
  ).toBeNull();
  expect(
    await clean.recover({ ...INPUT, recoveryName: "Ines" }, ignore),
  ).toBeNull();
});

test("a short passphrase or a missing name is refused before anything is derived", async () => {
  const short = { passphrase: "too short", recoveryName: " " };
  expect(bundleInputProblems(short)).toEqual({
    isNameMissing: true,
    isPassphraseShort: true,
  });
  expect(bundleInputProblems(INPUT)).toEqual({
    isNameMissing: false,
    isPassphraseShort: false,
  });
  await expect(
    bundlesOn(ROOT_SECRET).store(short, () => undefined),
  ).rejects.toThrow(/12 characters/);
});

test("a Keep that cannot be reached fails loudly instead of finding nothing", async () => {
  const offline = bundlesOn(null, "http://127.0.0.1:9");
  await expect(offline.recover(INPUT, () => undefined)).rejects.toThrow();
});
