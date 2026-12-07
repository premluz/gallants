import {
  derivePersonaKeys,
  EVENT,
  type Hex,
  personaScopeOf,
} from "@gallants/protocol";
import type { RootSecretVault } from "../platform/rootSecretVault.ts";
import type { SyncSummary } from "../store/messages.ts";
import type { StoreClient } from "../store/storeClient.ts";
import {
  type Availability,
  type AvailabilityChange,
  availabilityFields,
  summarizeAvailability,
} from "./availabilityFields.ts";
import {
  PROFILE_VISIBILITY,
  type ProfileFields,
  profileEvent,
  randomId,
} from "./profileEvent.ts";
import {
  changedFields,
  type ProfileChange,
  type ProfileSummary,
  type RegistrationInput,
  registrationFields,
  summarize,
} from "./profileFields.ts";

/** Public keys only: private keys stay behind the vault (REQ-030). */
export interface Account {
  named: Hex;
  masked: Hex;
  /** Null when the keys exist but the first coat of arms was never saved. */
  profile: ProfileSummary | null;
  /** Read from the same profile; nothing set until the member sets it. */
  availability: Availability;
}

export interface AccountService {
  /** Null when this device holds no account. */
  load(): Promise<Account | null>;
  /** Seals a new root secret on this device. Refuses when an account exists. */
  create(rootSecret: Hex): Promise<void>;
  saveFirstProfile(input: RegistrationInput): Promise<Account>;
  /** Writes what differs from the stored coat of arms; nothing when nothing does. */
  changeProfile(wanted: ProfileChange): Promise<Account>;
  /** One switch or the weekly pattern (REQ-069); nothing is written when nothing differs. */
  changeAvailability(change: AvailabilityChange): Promise<Account>;
  /** One exchange with the Keep, then the account as the device now holds it. */
  /**
   * `isRetry` sends postponed events at once: for a sync the member asked for or the
   * returning network caused, not for a timer.
   */
  sync(isRetry: boolean): Promise<{ summary: SyncSummary; account: Account }>;
}

export interface AccountDeps {
  vault: RootSecretVault;
  openStore: () => Promise<StoreClient>;
  now: () => number;
  keepUrl: string;
}

const { coatOfArms, availability } = PROFILE_VISIBILITY;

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
    const fields = stored === null || stored.removed ? null : stored.fields;
    return {
      named: named.publicKey,
      masked: masked.publicKey,
      profile: fields === null ? null : summarize(fields),
      availability: summarizeAvailability(fields ?? {}),
    };
  }

  /** Signs and keeps one change to the masked persona's profile. */
  async function write(change: ProfileFields): Promise<Account> {
    const rootSecret = await deps.vault.open();
    const { masked } = derivePersonaKeys(rootSecret);
    const scope = personaScopeOf(masked.publicKey);
    const store = await opened();
    const head = await store.head(scope, EVENT.profileSet, masked.publicKey);
    const event = profileEvent(rootSecret, change, {
      now: deps.now(),
      salt: randomId(),
      entity: head.latest?.entity ?? randomId(),
      lamport: head.lamport + 1,
      parents: head.latest === null ? [] : [head.latest.id],
    });
    await store.record(event);
    return accountOf(rootSecret);
  }

  /** The account as stored, for a change that needs a coat of arms to change. */
  async function current() {
    const account = await accountOf(await deps.vault.open());
    if (account.profile === null) {
      throw new Error("Account: there is no coat of arms to change yet");
    }
    return { account, profile: account.profile };
  }

  const writeIfAny = (account: Account, change: ProfileFields) =>
    Object.keys(change.fields).length === 0 ? account : write(change);

  return {
    async load() {
      if (!(await deps.vault.hasSecret())) return null;
      return accountOf(await deps.vault.open());
    },
    create: (rootSecret) => deps.vault.seal(rootSecret),
    saveFirstProfile: (input) =>
      write({ fields: registrationFields(input), visibility: coatOfArms }),
    async changeProfile(wanted) {
      const { account, profile } = await current();
      const fields = changedFields(profile, wanted);
      return writeIfAny(account, { fields, visibility: coatOfArms });
    },
    async changeAvailability(change) {
      const { account } = await current();
      const fields = availabilityFields(
        account.availability,
        change,
        deps.now(),
      );
      return writeIfAny(account, { fields, visibility: availability });
    },
    async sync(isRetry) {
      const rootSecret = await deps.vault.open();
      // Only the masked persona has anything to exchange until the named one gets a
      // profile; each persona will say its own hello, so the Keep sees no link (REQ-034).
      const { masked } = derivePersonaKeys(rootSecret);
      const summary = await (await opened()).sync({
        keep: deps.keepUrl,
        identity: masked,
        scopes: [personaScopeOf(masked.publicKey)],
        isRetry,
      });
      return { summary, account: await accountOf(rootSecret) };
    },
  };
}
