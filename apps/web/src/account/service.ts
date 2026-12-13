import { deriveInWorker } from "../bundle/deriveInWorker.ts";
import {
  createRecoveryBundles,
  type RecoveryBundles,
} from "../bundle/recoveryBundle.ts";
import {
  type ChronicleService,
  createChronicleService,
} from "../chronicle/chronicleService.ts";
import {
  type CircleService,
  createCircleService,
} from "../circles/circleService.ts";
import {
  createRosterService,
  type RosterService,
} from "../circles/rosterService.ts";
import {
  type AssistService,
  createAssistService,
} from "../dispatch/assistService.ts";
import {
  createDispatchService,
  type DispatchService,
} from "../dispatch/dispatchService.ts";
import {
  createIntakeService,
  type IntakeService,
} from "../intake/intakeService.ts";
import { keepUrl, STORE_FILENAME } from "../order.ts";
import { ORDER_ROOT_KEY } from "../orderKey.ts";
import { deviceRecord, deviceVault } from "../platform/deviceVault.ts";
import {
  createSealedRecord,
  createWebVault,
  type RootSecretVault,
  type VaultOptions,
} from "../platform/rootSecretVault.ts";
import {
  createQuestService,
  type QuestService,
} from "../quests/questService.ts";
import {
  createMemberReports,
  type MemberReports,
} from "../reports/memberReports.ts";
import { openStoreClient, type StoreClient } from "../store/storeClient.ts";
import { type AccountService, createAccountService } from "./accountService.ts";

let service: AccountService | null = null;
let circles: CircleService | null = null;
let roster: RosterService | null = null;
let reports: MemberReports | null = null;
let intake: IntakeService | null = null;
let assists: AssistService | null = null;
let chronicle: ChronicleService | null = null;
let dispatch: DispatchService | null = null;
let quests: QuestService | null = null;
let store: Promise<StoreClient> | null = null;
let bundles: RecoveryBundles | null = null;
let vault: RootSecretVault | null = null;

const vaultOptions = (): VaultOptions => ({
  idb: indexedDB,
  subtle: crypto.subtle,
});
const BUNDLE_RECORD = "bundle";

/** The browser's vault on the web, the system's secure storage in a shell (REQ-030). */
const webVault = () => {
  vault ??= deviceVault(createWebVault(vaultOptions()));
  return vault;
};

/** The database file admits a single opener, so every service shares this one. */
const sharedStore = () => {
  store ??= openStoreClient({ filename: STORE_FILENAME, root: ORDER_ROOT_KEY });
  return store;
};

/** What every Circle service is made from: the page's one vault and one store. */
export const sharedDeps = () => ({
  vault: webVault(),
  store: sharedStore,
  now: Date.now,
});

/** One per page: the vault and the store each admit a single owner. */
export function accountService(): AccountService {
  service ??= createAccountService({
    vault: webVault(),
    openStore: sharedStore,
    now: Date.now,
    keepUrl: keepUrl(),
    followUp: async () =>
      (await rosterService().syncCards()) + (await dispatchService().settle()),
  });
  return service;
}

export function circleService(): CircleService {
  circles ??= createCircleService({
    vault: webVault(),
    store: sharedStore,
    now: Date.now,
  });
  return circles;
}

export function rosterService(): RosterService {
  roster ??= createRosterService({
    vault: webVault(),
    store: sharedStore,
    now: Date.now,
  });
  return roster;
}

export function memberReports(): MemberReports {
  reports ??= createMemberReports({
    vault: webVault(),
    store: sharedStore,
    now: Date.now,
  });
  return reports;
}

export function intakeService(): IntakeService {
  intake ??= createIntakeService({
    vault: webVault(),
    store: sharedStore,
    now: Date.now,
  });
  return intake;
}

export function chronicleService(): ChronicleService {
  chronicle ??= createChronicleService({
    vault: webVault(),
    store: sharedStore,
    now: Date.now,
    keepUrl: keepUrl(),
  });
  return chronicle;
}

export function questService(): QuestService {
  quests ??= createQuestService({
    vault: webVault(),
    store: sharedStore,
    now: Date.now,
    keepUrl: keepUrl(),
  });
  return quests;
}

export function assistService(): AssistService {
  assists ??= createAssistService({
    vault: webVault(),
    store: sharedStore,
    now: Date.now,
  });
  return assists;
}

export function dispatchService(): DispatchService {
  dispatch ??= createDispatchService({
    vault: webVault(),
    store: sharedStore,
    now: Date.now,
  });
  return dispatch;
}

export function recoveryBundles(): RecoveryBundles {
  bundles ??= createRecoveryBundles({
    vault: webVault(),
    record: deviceRecord(
      createSealedRecord(vaultOptions(), BUNDLE_RECORD),
      BUNDLE_RECORD,
    ),
    keepUrl: keepUrl(),
    now: Date.now,
    derive: deriveInWorker,
    fetch: (input, init) => fetch(input, init),
  });
  return bundles;
}
