// Which vault this device uses: the browser's (IndexedDB and WebCrypto) on the web, the
// system's secure storage in the mobile shells (TASK-031). The shell's code is loaded
// only inside a shell, so the web build fetches none of the plugin.
import type { RootSecretVault, SealedRecord } from "./rootSecretVault.ts";

type Native = {
  store: import("./nativeVault.ts").SecureStore;
  vault: typeof import("./nativeVault.ts");
};

let native: Promise<Native | null> | null = null;

function nativeOrNull(): Promise<Native | null> {
  native ??= (async () => {
    const { Capacitor } = await import("@capacitor/core");
    if (!Capacitor.isNativePlatform()) return null;
    const { SecureStoragePlugin } = await import(
      "capacitor-secure-storage-plugin"
    );
    return {
      store: SecureStoragePlugin,
      vault: await import("./nativeVault.ts"),
    };
  })();
  return native;
}

export function deviceVault(web: RootSecretVault): RootSecretVault {
  const chosen = async () => {
    const found = await nativeOrNull();
    return found === null ? web : found.vault.createNativeVault(found.store);
  };
  return {
    hasSecret: async () => (await chosen()).hasSecret(),
    seal: async (rootSecret) => (await chosen()).seal(rootSecret),
    open: async () => (await chosen()).open(),
  };
}

export function deviceRecord(web: SealedRecord, name: string): SealedRecord {
  const chosen = async () => {
    const found = await nativeOrNull();
    return found === null
      ? web
      : found.vault.createNativeRecord(found.store, name);
  };
  return {
    read: async () => (await chosen()).read(),
    write: async (text) => (await chosen()).write(text),
  };
}

/** In a shell, removes what the app keeps in secure storage; nothing on the web. */
export async function forgetDeviceSecrets(): Promise<void> {
  const found = await nativeOrNull();
  if (found !== null) await found.vault.forgetNative(found.store);
}
