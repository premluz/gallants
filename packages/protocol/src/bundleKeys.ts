// What the passphrase and the recovery name turn into (ADR-018): one scrypt run, split
// by HKDF into a locator the Keep files the bundle under, a key that seals the root
// secret, and a signing key that alone may replace or delete the bundle.
import { hkdf } from "@noble/hashes/hkdf.js";
import { scryptAsync } from "@noble/hashes/scrypt.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, concatBytes, utf8ToBytes } from "@noble/hashes/utils.js";
import { type Hex, type KeyPair, publicKeyOf } from "./crypto.ts";

/** OWASP's scrypt setting with 128 MiB of memory (FACT-040); to be measured on a phone. */
export const BUNDLE_KDF = { N: 2 ** 17, r: 8, p: 1, dkLen: 64 } as const;

/** Counted in characters after normalization (ADR-018, decision 7). */
export const MIN_PASSPHRASE_LENGTH = 12;

const SALT_CONTEXT = "gallants/v1/bundle";
const INFO_PREFIX = "gallants/v1/bundle/";
const PART_BYTES = 32;
const SALT_SEPARATOR = new Uint8Array([0]);

export interface BundleKeys {
  /** Where the Keep files the bundle; reveals nothing without the passphrase. */
  locator: Hex;
  /** AES-256-GCM key for the root secret. Never leaves the device. */
  sealingKey: Hex;
  /** Its public half is stored with the bundle; its signature gates every change. */
  signing: KeyPair;
}

export function normalizePassphrase(passphrase: string): string {
  return passphrase.normalize("NFKC");
}

/** Spaces at the ends and letter case never decide whether a name matches. */
export function normalizeRecoveryName(name: string): string {
  return name.normalize("NFKC").trim().toLowerCase();
}

export function isPassphraseLongEnough(passphrase: string): boolean {
  return [...normalizePassphrase(passphrase)].length >= MIN_PASSPHRASE_LENGTH;
}

function saltOf(recoveryName: string): Uint8Array {
  return concatBytes(
    utf8ToBytes(SALT_CONTEXT),
    SALT_SEPARATOR,
    utf8ToBytes(normalizeRecoveryName(recoveryName)),
  );
}

function part(stretched: Uint8Array, name: string): Hex {
  return bytesToHex(
    hkdf(
      sha256,
      stretched,
      undefined,
      utf8ToBytes(INFO_PREFIX + name),
      PART_BYTES,
    ),
  );
}

/** The split alone, for tests and vectors that must not pay for scrypt each time. */
export function bundleKeysFrom(stretched: Uint8Array): BundleKeys {
  if (stretched.length !== BUNDLE_KDF.dkLen) {
    throw new TypeError(
      `bundleKeysFrom: expected ${BUNDLE_KDF.dkLen} stretched bytes, got ${stretched.length}`,
    );
  }
  const secretKey = part(stretched, "signing");
  return {
    locator: part(stretched, "locator"),
    sealingKey: part(stretched, "sealing"),
    signing: { secretKey, publicKey: publicKeyOf(secretKey) },
  };
}

/** The scrypt run itself; yields to the event loop and reports progress from 0 to 1. */
export function stretchPassphrase(
  passphrase: string,
  recoveryName: string,
  onProgress: (progress: number) => void,
): Promise<Uint8Array> {
  return scryptAsync(normalizePassphrase(passphrase), saltOf(recoveryName), {
    ...BUNDLE_KDF,
    onProgress,
  });
}

export async function deriveBundleKeys(
  passphrase: string,
  recoveryName: string,
  onProgress: (progress: number) => void,
): Promise<BundleKeys> {
  return bundleKeysFrom(
    await stretchPassphrase(passphrase, recoveryName, onProgress),
  );
}
