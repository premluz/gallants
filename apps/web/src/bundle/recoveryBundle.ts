// REQ-032 (b) on the web, after ADR-018: the root secret sealed under the passphrase
// and filed on the home Keep, and found again with nothing but the passphrase and the
// recovery name. Storing and finding both need the network; nothing else here does.
import {
  type BundleKeys,
  type BundleWrite,
  type Hex,
  isPassphraseLongEnough,
  MIN_PASSPHRASE_LENGTH,
  openBundle,
  parseBundleWrite,
  sealBundle,
} from "@gallants/protocol";
import type {
  RootSecretVault,
  SealedRecord,
} from "../platform/rootSecretVault.ts";
import { isRecord } from "../store/messages.ts";
import {
  afterStoring,
  type BundleRecord,
  deleteOf,
  parseBundleRecord,
  refOf,
} from "./bundleRecord.ts";

export interface BundleInput {
  passphrase: string;
  recoveryName: string;
}

export type Derive = (
  passphrase: string,
  recoveryName: string,
  onProgress: (share: number) => void,
) => Promise<BundleKeys>;

export interface RecoveryBundles {
  /**
   * Seals this device's root secret and files it on the Keep, then deletes the bundle
   * it replaces. `retiredLeft` counts replaced bundles the Keep could not be reached to
   * delete; the next store tries them again.
   */
  store(
    input: BundleInput,
    onProgress: (share: number) => void,
  ): Promise<{ retiredLeft: number }>;
  /** The root secret and the bundle's keys, or null when the Keep holds nothing. */
  recover(
    input: BundleInput,
    onProgress: (share: number) => void,
  ): Promise<{ rootSecret: Hex; keys: BundleKeys } | null>;
  /** A device restored from a bundle takes it as its current one. */
  adopt(keys: BundleKeys): Promise<void>;
  /** Sends deletes still owed for replaced bundles; returns how many are still owed. */
  retryRetired(): Promise<number>;
  /** Deletes every bundle of this device from the Keep; throws while one is left. */
  forget(): Promise<void>;
}

export interface BundleDeps {
  vault: RootSecretVault;
  /** What this device knows of its bundles, sealed beside the root secret. */
  record: SealedRecord;
  keepUrl: string;
  now: () => number;
  derive: Derive;
  fetch: typeof fetch;
}

/** The checks the form makes before the slow part; both must hold to store. */
export function bundleInputProblems(input: BundleInput) {
  return {
    isNameMissing: input.recoveryName.trim() === "",
    isPassphraseShort: !isPassphraseLongEnough(input.passphrase),
  };
}

async function answer(response: Response, action: string): Promise<unknown> {
  const body: unknown = await response.json();
  if (!response.ok) {
    const reason = isRecord(body) ? body.error : body;
    throw new Error(
      `Keep: ${action} failed with ${response.status}: ${String(reason)}`,
    );
  }
  return body;
}

export function createRecoveryBundles(deps: BundleDeps): RecoveryBundles {
  const post = async (path: string, body: unknown, action: string) =>
    answer(
      await deps.fetch(`${deps.keepUrl}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
      action,
    );
  const remember = (record: BundleRecord) =>
    deps.record.write(JSON.stringify(record));

  async function filed(locator: Hex): Promise<BundleWrite | null> {
    const body = await answer(
      await deps.fetch(`${deps.keepUrl}/bundle?locator=${locator}`),
      "finding the bundle",
    );
    if (!isRecord(body) || body.bundle === null) return null;
    const bundle = parseBundleWrite(body.bundle);
    if (bundle === null) {
      throw new Error("Keep: the bundle it returned is damaged or unsigned");
    }
    return bundle;
  }

  /** Deletes what it can; a Keep out of reach leaves the rest retired, other refusals throw. */
  async function deleteRetired(record: BundleRecord): Promise<number> {
    const left = [];
    for (const ref of record.retired) {
      try {
        await post("/bundle/delete", deleteOf(ref, deps.now()), "deleting");
      } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        left.push(ref);
      }
    }
    await remember({ ...record, retired: left });
    return left.length;
  }

  return {
    async store(input, onProgress) {
      const { isNameMissing, isPassphraseShort } = bundleInputProblems(input);
      if (isNameMissing || isPassphraseShort) {
        throw new Error(
          `Recovery bundle: needs a recovery name and a passphrase of ${MIN_PASSPHRASE_LENGTH} characters or more`,
        );
      }
      const rootSecret = await deps.vault.open();
      const keys = await deps.derive(
        input.passphrase,
        input.recoveryName,
        onProgress,
      );
      const bundle = await sealBundle(rootSecret, keys, deps.now());
      await post("/bundle", bundle, "storing the bundle");
      // Remembered before deleting, so a cut connection cannot lose a retired bundle.
      const known = parseBundleRecord(await deps.record.read());
      const record = afterStoring(known, refOf(keys));
      await remember(record);
      return { retiredLeft: await deleteRetired(record) };
    },
    async recover(input, onProgress) {
      const keys = await deps.derive(
        input.passphrase,
        input.recoveryName,
        onProgress,
      );
      const bundle = await filed(keys.locator);
      if (bundle === null) return null;
      // Filed under this pair's locator and still not opening is damage, not a typo.
      return { rootSecret: await openBundle(bundle, keys), keys };
    },
    async adopt(keys) {
      const known = parseBundleRecord(await deps.record.read());
      await remember(afterStoring(known, refOf(keys)));
    },
    async retryRetired() {
      const known = parseBundleRecord(await deps.record.read());
      // Called after every sync: with nothing owed, the vault is not written.
      if (known.retired.length === 0) return 0;
      return deleteRetired(known);
    },
    async forget() {
      const { current, retired } = parseBundleRecord(await deps.record.read());
      const all = current === null ? retired : [current, ...retired];
      if (all.length === 0) return;
      if ((await deleteRetired({ current: null, retired: all })) > 0) {
        throw new Error("Keep: out of reach, so the bundle is still there");
      }
    },
  };
}
