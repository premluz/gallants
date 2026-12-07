// What a device remembers of its recovery bundles (ADR-018, decision 6): the current
// one, so a new passphrase can retire it, and retired ones the Keep has not yet
// confirmed deleting. A locator and a bundle key let a holder replace or delete a
// bundle, never open it; the record is sealed in the vault all the same.
import {
  type BundleDelete,
  type BundleKeys,
  bundleDelete,
  type Hex,
  isHex256,
  publicKeyOf,
} from "@gallants/protocol";
import { isRecord } from "../store/messages.ts";

export type BundleRef = { locator: Hex; secretKey: Hex };
export type BundleRecord = { current: BundleRef | null; retired: BundleRef[] };

export const NO_BUNDLE: BundleRecord = { current: null, retired: [] };

export function refOf(keys: BundleKeys): BundleRef {
  return { locator: keys.locator, secretKey: keys.signing.secretKey };
}

function refFrom(value: unknown): BundleRef {
  if (isRecord(value) && isHex256(value.locator) && isHex256(value.secretKey)) {
    return { locator: value.locator, secretKey: value.secretKey };
  }
  throw new Error("Bundle record: an entry is not a locator and a key");
}

export function parseBundleRecord(text: string | null): BundleRecord {
  if (text === null) return NO_BUNDLE;
  const value: unknown = JSON.parse(text);
  if (!isRecord(value) || !Array.isArray(value.retired)) {
    throw new Error("Bundle record: not a record of bundles");
  }
  return {
    current: value.current === null ? null : refFrom(value.current),
    retired: value.retired.map(refFrom),
  };
}

/** The new bundle becomes current; the one it replaces, under another locator, retires. */
export function afterStoring(
  known: BundleRecord,
  stored: BundleRef,
): BundleRecord {
  const replaced =
    known.current !== null && known.current.locator !== stored.locator
      ? [known.current]
      : [];
  return {
    current: stored,
    retired: [
      ...known.retired.filter((ref) => ref.locator !== stored.locator),
      ...replaced,
    ],
  };
}

export function deleteOf(ref: BundleRef, at: number): BundleDelete {
  const signing = {
    secretKey: ref.secretKey,
    publicKey: publicKeyOf(ref.secretKey),
  };
  return bundleDelete({ locator: ref.locator, signing }, at);
}
