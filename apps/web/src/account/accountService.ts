import {
  derivePersonaKeys,
  EVENT,
  type Hex,
  type PersonaKind,
  personaScopeOf,
  splitByAudience,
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
import { type CraftList, craftListOf } from "./craftList.ts";
import { syncPersonas } from "./personaSync.ts";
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

/** One persona as this device holds it. Public key only: private keys stay behind the vault (REQ-030). */
export interface Persona {
  key: Hex;
  /** Null until this persona's first coat of arms is saved. */
  profile: ProfileSummary | null;
  /** Read from the same profile; nothing set until the member sets it. */
  availability: Availability;
}

/** Each persona has its own profile and history; nothing is shared between them (REQ-070). */
export type Account = Readonly<Record<PersonaKind, Persona>>;

export interface AccountService {
  /** Null when this device holds no account. */
  load(): Promise<Account | null>;
  /** Seals a new root secret on this device. Refuses when an account exists. */
  create(rootSecret: Hex): Promise<void>;
  saveFirstProfile(
    kind: PersonaKind,
    input: RegistrationInput,
  ): Promise<Account>;
  /** Writes what differs from the stored coat of arms; nothing when nothing does. */
  changeProfile(kind: PersonaKind, wanted: ProfileChange): Promise<Account>;
  /** One switch or the weekly pattern (REQ-069); nothing is written when nothing differs. */
  changeAvailability(
    kind: PersonaKind,
    change: AvailabilityChange,
  ): Promise<Account>;
  /**
   * One exchange with the Keep per persona, then the account as the device now holds
   * it. `isRetry` sends postponed events at once: for a sync the member asked for or
   * the returning network caused, not for a timer.
   */
  sync(isRetry: boolean): Promise<{ summary: SyncSummary; account: Account }>;
  /** The craft list as this device holds it: the bundled copy before the first sync. */
  crafts(): Promise<CraftList>;
}

export interface AccountDeps {
  vault: RootSecretVault;
  openStore: () => Promise<StoreClient>;
  now: () => number;
  keepUrl: string;
  /** Brings each Circle's card in line with the profile; how many events it wrote. */
  writeCards: () => Promise<number>;
}

const { coatOfArms, availability } = PROFILE_VISIBILITY;

export function createAccountService(deps: AccountDeps): AccountService {
  // One store for the life of the page: the database file admits a single opener.
  let store: Promise<StoreClient> | null = null;
  const opened = () => {
    store ??= deps.openStore();
    return store;
  };

  async function personaOf(kind: PersonaKind, key: Hex): Promise<Persona> {
    const stored = await (await opened()).profile(personaScopeOf(key), key);
    const fields = stored === null || stored.removed ? null : stored.fields;
    return {
      key,
      profile: fields === null ? null : summarize(kind, fields),
      availability: summarizeAvailability(fields ?? {}),
    };
  }

  async function accountOf(rootSecret: Hex): Promise<Account> {
    const keys = derivePersonaKeys(rootSecret);
    return {
      masked: await personaOf("masked", keys.masked.publicKey),
      named: await personaOf("named", keys.named.publicKey),
    };
  }

  /** Signs and keeps one change to one persona's profile. */
  async function write(
    kind: PersonaKind,
    change: ProfileFields,
  ): Promise<Account> {
    const rootSecret = await deps.vault.open();
    const { publicKey } = derivePersonaKeys(rootSecret)[kind];
    const scope = personaScopeOf(publicKey);
    const store = await opened();
    const head = await store.head(scope, EVENT.profileSet, publicKey);
    const event = profileEvent({ rootSecret, kind }, change, {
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
  async function current(kind: PersonaKind) {
    const account = await accountOf(await deps.vault.open());
    const { profile } = account[kind];
    if (profile === null) {
      throw new Error(
        `Account: the ${kind} persona has no coat of arms to change yet`,
      );
    }
    return { account, profile };
  }

  const writeIfAny = (
    kind: PersonaKind,
    account: Account,
    change: ProfileFields,
  ) =>
    Object.keys(change.fields).length === 0 ? account : write(kind, change);

  return {
    async load() {
      if (!(await deps.vault.hasSecret())) return null;
      return accountOf(await deps.vault.open());
    },
    create: (rootSecret) => deps.vault.seal(rootSecret),
    saveFirstProfile: (kind, input) =>
      write(kind, {
        fields: registrationFields(kind, input),
        visibility: coatOfArms,
      }),
    async changeProfile(kind, wanted) {
      const { account, profile } = await current(kind);
      // The radius is for Marshals, so it travels apart from the coat of arms.
      let latest = account;
      for (const part of splitByAudience(
        changedFields(kind, profile, wanted),
      )) {
        latest = await write(kind, {
          fields: part.fields,
          visibility: part.audience,
        });
      }
      return latest;
    },
    async changeAvailability(kind, change) {
      const { account } = await current(kind);
      const fields = availabilityFields(
        account[kind].availability,
        change,
        deps.now(),
      );
      return writeIfAny(kind, account, { fields, visibility: availability });
    },
    crafts: async () => craftListOf(await (await opened()).skills()),
    async sync(isRetry) {
      const rootSecret = await deps.vault.open();
      const exchange = async () =>
        syncPersonas(await opened(), derivePersonaKeys(rootSecret), {
          keep: deps.keepUrl,
          isRetry,
        });
      await deps.writeCards();
      const first = await exchange();
      // What arrived may let a card be written, such as an admission: send it now.
      const summary = (await deps.writeCards()) > 0 ? await exchange() : first;
      return { summary, account: await accountOf(rootSecret) };
    },
  };
}
