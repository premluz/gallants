// The recovery bundle as it travels and rests on the Keep (ADR-018). Sealing uses the
// platform's WebCrypto AES-256-GCM, so this is the protocol's only asynchronous module.
// Checking a write or a delete is synchronous: the Keep needs no WebCrypto for it.
import { bytesToHex, hexToBytes, randomBytes } from "@noble/hashes/utils.js";
import type { BundleKeys } from "./bundleKeys.ts";
import { canonicalize, isRecord, type JsonObject } from "./canonical.ts";
import { type Hex, isHex256, sha256Hex, signHex, verifyHex } from "./crypto.ts";

export const BUNDLE_VERSION = 1;

const SEAL_ALGORITHM = "AES-GCM";
// 96 bits is the nonce length AES-GCM is specified for (NIST SP 800-38D).
const NONCE_BYTES = 12;
// Version 1 seals only the 32-byte root secret, followed by GCM's 16-byte tag.
const SEALED_BYTES = 32 + 16;
const HEX_TEXT = /^[0-9a-f]*$/;
const CONTEXT = {
  seal: "gallants/v1/bundle/seal",
  write: "gallants/v1/bundle/write",
  delete: "gallants/v1/bundle/delete",
} as const;

/** What the Keep stores and hands back. `at` orders changes: an older one is refused. */
export interface BundleWrite {
  version: typeof BUNDLE_VERSION;
  locator: Hex;
  key: Hex;
  at: number;
  nonce: Hex;
  sealed: Hex;
  sig: Hex;
}

export interface BundleDelete {
  version: typeof BUNDLE_VERSION;
  locator: Hex;
  key: Hex;
  at: number;
  sig: Hex;
}

type Unsigned<T> = Omit<T, "sig">;

function digestOf(context: string, fields: JsonObject): Hex {
  return sha256Hex(canonicalize({ context, ...fields }));
}

function additionalData(locator: Hex): Uint8Array<ArrayBuffer> {
  const text = canonicalize({
    context: CONTEXT.seal,
    version: BUNDLE_VERSION,
    locator,
  });
  return new TextEncoder().encode(text);
}

function aesKey(sealingKey: Hex, use: KeyUsage): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    Uint8Array.from(hexToBytes(sealingKey)),
    SEAL_ALGORITHM,
    false,
    [use],
  );
}

/** With a chosen nonce, for the published vectors only; `sealBundle` draws a fresh one. */
export async function sealBundleWithNonce(
  rootSecret: Hex,
  keys: BundleKeys,
  at: number,
  nonce: Hex,
): Promise<BundleWrite> {
  if (!isHex256(rootSecret)) {
    throw new TypeError("sealBundle: the root secret must be 32 bytes of hex");
  }
  const sealed = await crypto.subtle.encrypt(
    {
      name: SEAL_ALGORITHM,
      iv: Uint8Array.from(hexToBytes(nonce)),
      additionalData: additionalData(keys.locator),
    },
    await aesKey(keys.sealingKey, "encrypt"),
    Uint8Array.from(hexToBytes(rootSecret)),
  );
  const unsigned: Unsigned<BundleWrite> = {
    version: BUNDLE_VERSION,
    locator: keys.locator,
    key: keys.signing.publicKey,
    at,
    nonce,
    sealed: bytesToHex(new Uint8Array(sealed)),
  };
  const sig = signHex(
    digestOf(CONTEXT.write, unsigned),
    keys.signing.secretKey,
  );
  return { ...unsigned, sig };
}

export function sealBundle(
  rootSecret: Hex,
  keys: BundleKeys,
  at: number,
): Promise<BundleWrite> {
  return sealBundleWithNonce(
    rootSecret,
    keys,
    at,
    bytesToHex(randomBytes(NONCE_BYTES)),
  );
}

/** Throws when the keys do not open it: a wrong passphrase, name or a damaged copy. */
export async function openBundle(
  bundle: BundleWrite,
  keys: BundleKeys,
): Promise<Hex> {
  if (bundle.locator !== keys.locator) {
    throw new Error("openBundle: the bundle is filed under another locator");
  }
  try {
    const plain = await crypto.subtle.decrypt(
      {
        name: SEAL_ALGORITHM,
        iv: Uint8Array.from(hexToBytes(bundle.nonce)),
        additionalData: additionalData(bundle.locator),
      },
      await aesKey(keys.sealingKey, "decrypt"),
      Uint8Array.from(hexToBytes(bundle.sealed)),
    );
    return bytesToHex(new Uint8Array(plain));
  } catch (cause) {
    throw new Error("openBundle: these keys do not open the bundle", { cause });
  }
}

/** Needs only the locator and the bundle key, which a device may keep to retire it. */
export function bundleDelete(
  keys: Pick<BundleKeys, "locator" | "signing">,
  at: number,
): BundleDelete {
  const unsigned: Unsigned<BundleDelete> = {
    version: BUNDLE_VERSION,
    locator: keys.locator,
    key: keys.signing.publicKey,
    at,
  };
  const sig = signHex(
    digestOf(CONTEXT.delete, unsigned),
    keys.signing.secretKey,
  );
  return { ...unsigned, sig };
}

function headerOf(input: unknown): Unsigned<BundleDelete> | null {
  if (!isRecord(input)) return null;
  const { version, locator, key, at } = input;
  if (version !== BUNDLE_VERSION || !isHex256(locator) || !isHex256(key)) {
    return null;
  }
  if (typeof at !== "number" || !Number.isSafeInteger(at) || at < 0) {
    return null;
  }
  return { version, locator, key, at };
}

function isHexText(value: unknown, bytes: number): value is Hex {
  return (
    typeof value === "string" &&
    HEX_TEXT.test(value) &&
    value.length === bytes * 2
  );
}

/** The write as sent, when well formed and signed by the key it names; else null. */
export function parseBundleWrite(input: unknown): BundleWrite | null {
  const header = headerOf(input);
  if (header === null || !isRecord(input)) return null;
  const { nonce, sealed, sig } = input;
  if (!isHexText(nonce, NONCE_BYTES) || !isHexText(sealed, SEALED_BYTES))
    return null;
  const unsigned = { ...header, nonce, sealed };
  if (typeof sig !== "string") return null;
  return verifyHex(sig, digestOf(CONTEXT.write, unsigned), header.key)
    ? { ...unsigned, sig }
    : null;
}

export function parseBundleDelete(input: unknown): BundleDelete | null {
  const header = headerOf(input);
  if (header === null || !isRecord(input)) return null;
  const { sig } = input;
  if (typeof sig !== "string") return null;
  return verifyHex(sig, digestOf(CONTEXT.delete, header), header.key)
    ? { ...header, sig }
    : null;
}
