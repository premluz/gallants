import { keepUrl, ORDER_ROOT_KEY, STORE_FILENAME } from "../order.ts";
import { createWebVault } from "../platform/rootSecretVault.ts";
import { openStoreClient } from "../store/storeClient.ts";
import { type AccountService, createAccountService } from "./accountService.ts";

let service: AccountService | null = null;

/** One per page: the vault and the store each admit a single owner. */
export function accountService(): AccountService {
  service ??= createAccountService({
    vault: createWebVault({ idb: indexedDB, subtle: crypto.subtle }),
    openStore: () =>
      openStoreClient({ filename: STORE_FILENAME, root: ORDER_ROOT_KEY }),
    now: Date.now,
    keepUrl: keepUrl(),
  });
  return service;
}
