import { deriveInWorker } from "../bundle/deriveInWorker.ts";
import {
  createRecoveryBundles,
  type RecoveryBundles,
} from "../bundle/recoveryBundle.ts";
import { keepUrl, ORDER_ROOT_KEY, STORE_FILENAME } from "../order.ts";
import {
  createWebVault,
  type RootSecretVault,
} from "../platform/rootSecretVault.ts";
import { openStoreClient } from "../store/storeClient.ts";
import { type AccountService, createAccountService } from "./accountService.ts";

let service: AccountService | null = null;
let bundles: RecoveryBundles | null = null;
let vault: RootSecretVault | null = null;

const webVault = () => {
  vault ??= createWebVault({ idb: indexedDB, subtle: crypto.subtle });
  return vault;
};

/** One per page: the vault and the store each admit a single owner. */
export function accountService(): AccountService {
  service ??= createAccountService({
    vault: webVault(),
    openStore: () =>
      openStoreClient({ filename: STORE_FILENAME, root: ORDER_ROOT_KEY }),
    now: Date.now,
    keepUrl: keepUrl(),
  });
  return service;
}

export function recoveryBundles(): RecoveryBundles {
  bundles ??= createRecoveryBundles({
    vault: webVault(),
    keepUrl: keepUrl(),
    now: Date.now,
    derive: deriveInWorker,
    fetch: (input, init) => fetch(input, init),
  });
  return bundles;
}
