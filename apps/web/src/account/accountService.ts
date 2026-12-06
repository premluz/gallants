import {
  derivePersonaKeys,
  type Hex,
  personaScopeOf,
} from "@gallants/protocol";
import type { RootSecretVault } from "../platform/rootSecretVault.ts";
import type { StoreClient } from "../store/storeClient.ts";
import { firstProfileEvent, randomId } from "./firstProfile.ts";
import {
  type ProfileSummary,
  type RegistrationInput,
  summarize,
} from "./profileFields.ts";

/** Public keys only: private keys stay behind the vault (REQ-030). */
export interface Account {
  named: Hex;
  masked: Hex;
  /** Null when the keys exist but the first coat of arms was never saved. */
  profile: ProfileSummary | null;
}

export interface AccountService {
  /** Null when this device holds no account. */
  load(): Promise<Account | null>;
  /** Seals a new root secret on this device. Refuses when an account exists. */
  create(rootSecret: Hex): Promise<void>;
  saveFirstProfile(input: RegistrationInput): Promise<Account>;
}

export interface AccountDeps {
  vault: RootSecretVault;
  openStore: () => Promise<StoreClient>;
  now: () => number;
}

export function createAccountService(deps: AccountDeps): AccountService {
  // One store for the life of the page: the database file admits a single opener.
  let store: Promise<StoreClient> | null = null;
  const opened = () => {
    store ??= deps.openStore();
    return store;
  };

  async function accountOf(rootSecret: Hex): Promise<Account> {
    const { named, masked } = derivePersonaKeys(rootSecret);
    const stored = await (await opened()).profile(
      personaScopeOf(masked.publicKey),
      masked.publicKey,
    );
    return {
      named: named.publicKey,
      masked: masked.publicKey,
      profile:
        stored === null || stored.removed ? null : summarize(stored.fields),
    };
  }

  return {
    async load() {
      if (!(await deps.vault.hasSecret())) return null;
      return accountOf(await deps.vault.open());
    },
    create: (rootSecret) => deps.vault.seal(rootSecret),
    async saveFirstProfile(input) {
      const rootSecret = await deps.vault.open();
      const event = firstProfileEvent(rootSecret, input, {
        now: deps.now(),
        entity: randomId(),
        salt: randomId(),
      });
      await (await opened()).record(event);
      return accountOf(rootSecret);
    },
  };
}
