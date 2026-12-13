// The native half of REQ-030 (TASK-031): in the mobile shells the root secret rests in
// the iOS Keychain or the Android Keystore, through the secure storage plugin, which
// encrypts at rest with a key the system holds. The same vault interface as the
// browser's; the rules are the same: one secret, never overwritten, checked when read.
import { type Hex, isHex256 } from "@gallants/protocol";
import type { SecureStoragePluginPlugin } from "capacitor-secure-storage-plugin";
import type { RootSecretVault, SealedRecord } from "./rootSecretVault.ts";

/** The part of the plugin the vault uses; a test passes a stand-in. */
export type SecureStore = Pick<
  SecureStoragePluginPlugin,
  "get" | "set" | "remove" | "keys"
>;

const PREFIX = "gallants.";
export const NATIVE_SECRET_KEY = `${PREFIX}root-secret`;

async function holds(store: SecureStore, key: string): Promise<boolean> {
  return (await store.keys()).value.includes(key);
}

/** The text under `key`, or null; read only after `keys` lists it, as `get` throws. */
async function read(store: SecureStore, key: string): Promise<string | null> {
  if (!(await holds(store, key))) return null;
  return (await store.get({ key })).value;
}

export function createNativeVault(store: SecureStore): RootSecretVault {
  return {
    hasSecret: () => holds(store, NATIVE_SECRET_KEY),
    async seal(rootSecret) {
      if (!isHex256(rootSecret)) {
        throw new TypeError("Vault: the root secret must be 32 bytes of hex");
      }
      if (await holds(store, NATIVE_SECRET_KEY)) {
        throw new Error("Vault: this device already holds a root secret");
      }
      await store.set({ key: NATIVE_SECRET_KEY, value: rootSecret });
    },
    async open(): Promise<Hex> {
      const secret = await read(store, NATIVE_SECRET_KEY);
      if (secret === null) {
        throw new Error("Vault: this device holds no root secret");
      }
      if (!isHex256(secret)) {
        throw new Error("Vault: the secret in secure storage is malformed");
      }
      return secret;
    },
  };
}

/** A replaceable text kept beside the root secret, as the browser's sealed record. */
export function createNativeRecord(
  store: SecureStore,
  record: string,
): SealedRecord {
  const key = `${PREFIX}${record}`;
  if (key === NATIVE_SECRET_KEY) {
    throw new Error(`Vault: ${record} is the root secret's record`);
  }
  return {
    read: () => read(store, key),
    async write(text) {
      await store.set({ key, value: text });
    },
  };
}

/** Account deletion (ADR-034, decision 6): everything this app put in secure storage. */
export async function forgetNative(store: SecureStore): Promise<void> {
  for (const key of (await store.keys()).value) {
    if (key.startsWith(PREFIX)) await store.remove({ key });
  }
}
