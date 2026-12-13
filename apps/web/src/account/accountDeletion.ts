// Account deletion (ADR-034, decisions 1 to 6). The device signs a redaction for every
// event of its own that goes with the account, then leaves each Circle, for both
// personas. It can start offline: the device is marked, shows only that it is waiting,
// and wipes its store and its vault once the Keep has accepted everything.
import {
  DEPARTURE_REASON,
  derivePersonaKeys,
  EVENT,
  type KeyPair,
  membershipEntity,
} from "@gallants/protocol";
import {
  type CircleDeps,
  createCircleWriter,
  PERSONA_KINDS,
} from "../circles/circleWriter.ts";
import { syncPersonas } from "./personaSync.ts";

/** Says across restarts that this device is deleting its account. */
export interface DeletionMark {
  isSet(): boolean;
  set(): void;
}

export type DeletionDeps = CircleDeps & {
  keepUrl: string;
  mark: DeletionMark;
  /** Removes this device's push registration from the Keep (decision 5). */
  forgetPush: () => Promise<void>;
  /** Removes the recovery bundles from the Keep (decision 5). */
  forgetBundles: () => Promise<void>;
  /** Deletes everything the app keeps on this device outside the store's file. */
  wipeDevice: () => Promise<void>;
};

export type DeletionProgress =
  | { isDone: true }
  /** `reason` is why this try stopped; null when the Keep only has not answered yet. */
  | { isDone: false; waiting: number; reason: string | null };

export interface AccountDeletion {
  isUnderWay(): boolean;
  /** Signs and keeps everything, then marks the device. Needs no network. */
  start(): Promise<void>;
  /** One try at finishing; wipes the device when the Keep has it all. */
  finish(): Promise<DeletionProgress>;
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export function createAccountDeletion(deps: DeletionDeps): AccountDeletion {
  const writer = createCircleWriter(deps);

  async function depart(by: KeyPair): Promise<void> {
    const store = await deps.store();
    const redaction = { type: EVENT.redacted, auth: null };
    for (const { scope, id } of await store.ownPayloads(by.publicKey)) {
      const fields = { target: id, reason: DEPARTURE_REASON };
      await writer.record(by, scope, redaction, fields);
    }
    for (const circle of await store.circles(by.publicKey)) {
      if (circle.status === "gone") continue;
      const entity = membershipEntity(circle.scope, by.publicKey);
      const leaving = { type: EVENT.membershipLeft, auth: null, entity };
      await writer.record(by, circle.scope, leaving, {});
    }
  }

  /** What the Keep holds outside the log; a Keep out of reach is the reason to wait. */
  async function offTheKeep(): Promise<string | null> {
    try {
      await deps.forgetPush();
      await deps.forgetBundles();
      return null;
    } catch (error) {
      return messageOf(error);
    }
  }

  return {
    isUnderWay: () => deps.mark.isSet(),
    async start() {
      const keys = derivePersonaKeys(await deps.vault.open());
      for (const kind of PERSONA_KINDS) await depart(keys[kind]);
      deps.mark.set();
    },
    async finish() {
      const store = await deps.store();
      const keys = derivePersonaKeys(await deps.vault.open());
      const options = { keep: deps.keepUrl, isRetry: true, isLeaving: true };
      const { waiting, failed } = await syncPersonas(store, keys, options);
      if (waiting > 0 || failed !== null) {
        return { isDone: false, waiting, reason: failed };
      }
      const reason = await offTheKeep();
      if (reason !== null) return { isDone: false, waiting, reason };
      await store.wipe();
      await deps.wipeDevice();
      return { isDone: true };
    },
  };
}
