import { expect, test } from "vitest";
import {
  bundleDelete,
  openBundle,
  parseBundleDelete,
  parseBundleWrite,
  sealBundle,
} from "./bundle.ts";
import {
  BUNDLE_KDF,
  bundleKeysFrom,
  deriveBundleKeys,
  isPassphraseLongEnough,
} from "./bundleKeys.ts";

const ROOT_SECRET = "44".repeat(32);
const AT = Date.UTC(2027, 0, 15);
const ignore = () => undefined;
const keysOf = (byte: number) =>
  bundleKeysFrom(new Uint8Array(BUNDLE_KDF.dkLen).fill(byte));

test("the same passphrase and name give the same keys; case and outer spaces of the name do not matter", async () => {
  const progress: number[] = [];
  const first = await deriveBundleKeys(
    "lantern orchard pebble",
    "Wren of Hollow",
    (step) => progress.push(step),
  );
  const again = await deriveBundleKeys(
    "lantern orchard pebble",
    "  wren of hollow ",
    ignore,
  );
  expect(again).toEqual(first);
  expect(progress.at(-1)).toBe(1);

  const otherName = await deriveBundleKeys(
    "lantern orchard pebble",
    "Wren of Hill",
    ignore,
  );
  const otherPassphrase = await deriveBundleKeys(
    "lantern orchard pebbles",
    "Wren of Hollow",
    ignore,
  );
  expect(otherName.locator).not.toBe(first.locator);
  expect(otherPassphrase.locator).not.toBe(first.locator);
  const parts = [first.locator, first.sealingKey, first.signing.secretKey];
  expect(new Set(parts).size).toBe(parts.length);
});

test("a passphrase needs twelve characters after normalization", () => {
  expect(isPassphraseLongEnough("eleven char")).toBe(false);
  expect(isPassphraseLongEnough("twelve chars")).toBe(true);
  // One letter written as two code points counts once.
  expect(isPassphraseLongEnough("é".repeat(11))).toBe(false);
});

test("a sealed bundle opens with its keys and with no others", async () => {
  const keys = keysOf(1);
  const bundle = await sealBundle(ROOT_SECRET, keys, AT);
  expect(bundle.sealed).not.toContain(ROOT_SECRET);
  expect(await openBundle(bundle, keys)).toBe(ROOT_SECRET);

  const stranger = keysOf(2);
  await expect(openBundle(bundle, stranger)).rejects.toThrow(/locator/);
  await expect(
    openBundle(bundle, { ...stranger, locator: keys.locator }),
  ).rejects.toThrow(/do not open/);
  const nonces = new Set(
    await Promise.all(
      [1, 2, 3].map(
        async () => (await sealBundle(ROOT_SECRET, keys, AT)).nonce,
      ),
    ),
  );
  expect(nonces.size).toBe(3);
});

test("a write is accepted only as signed by the key it names", async () => {
  const keys = keysOf(1);
  const bundle = await sealBundle(ROOT_SECRET, keys, AT);
  expect(parseBundleWrite(JSON.parse(JSON.stringify(bundle)))).toEqual(bundle);

  const flip = (hex: string) =>
    `${hex.startsWith("0") ? "1" : "0"}${hex.slice(1)}`;
  const tampered = [
    { ...bundle, sealed: flip(bundle.sealed) },
    { ...bundle, at: AT + 1 },
    { ...bundle, key: keysOf(2).signing.publicKey },
    { ...bundle, version: 2 },
    { ...bundle, sealed: `${bundle.sealed}00` },
    { ...bundle, at: -1 },
    null,
  ];
  for (const input of tampered) expect(parseBundleWrite(input)).toBeNull();
});

test("a delete is accepted only as signed by the bundle's key, and is not a write", () => {
  const keys = keysOf(1);
  const request = bundleDelete(keys, AT);
  expect(parseBundleDelete(request)).toEqual(request);
  expect(parseBundleDelete({ ...request, at: AT + 1 })).toBeNull();
  expect(
    parseBundleDelete({ ...request, key: keysOf(2).signing.publicKey }),
  ).toBeNull();
  expect(parseBundleWrite({ ...request, nonce: "00".repeat(12) })).toBeNull();
});
