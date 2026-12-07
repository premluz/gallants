import type { Hex, PersonaKind } from "@gallants/protocol";
import { useCallback, useEffect, useState } from "react";
import type { SyncSummary } from "../store/messages.ts";
import type { Account, AccountService } from "./accountService.ts";
import type { AvailabilityChange } from "./availabilityFields.ts";
import type { ProfileChange, RegistrationInput } from "./profileFields.ts";

export type AccountState =
  | { status: "loading" }
  | { status: "failed"; message: string }
  | { status: "loaded"; account: Account | null };

export type SyncState =
  | { status: "idle" }
  | { status: "syncing" }
  | { status: "done"; summary: SyncSummary };

const SYNC_RETRY_MS = 5_000;

function isUnfinished(summary: SyncSummary): boolean {
  return summary.failed !== null || summary.waiting > 0;
}

function failed(error: unknown): AccountState {
  const message = error instanceof Error ? error.message : String(error);
  return { status: "failed", message };
}

function useLoadedAccount(service: AccountService) {
  const [state, setState] = useState<AccountState>({ status: "loading" });
  useEffect(() => {
    let isCurrent = true;
    service.load().then(
      (account) => isCurrent && setState({ status: "loaded", account }),
      (error: unknown) => isCurrent && setState(failed(error)),
    );
    return () => {
      isCurrent = false;
    };
  }, [service]);
  return [state, setState] as const;
}

/** `onSynced` runs after each exchange with the Keep, whatever it brought. */
export function useAccount(
  service: AccountService,
  onSynced: () => Promise<void>,
) {
  const [state, setState] = useLoadedAccount(service);
  const [sync, setSync] = useState<SyncState>({ status: "idle" });
  const hasAccount = state.status === "loaded" && state.account !== null;

  /** `isAsked` is false for the timer below, which must neither flicker nor hurry. */
  const syncNow = useCallback(
    async (isAsked: boolean) => {
      if (isAsked) setSync({ status: "syncing" });
      try {
        const { summary, account } = await service.sync(isAsked);
        setState({ status: "loaded", account });
        setSync({ status: "done", summary });
        await onSynced();
      } catch (error) {
        setState(failed(error));
      }
    },
    [service, setState, onSynced],
  );

  // REQ-046: local first. The Keep hears of it as soon as there is an account on the
  // device (loaded, registered or restored) and whenever the network comes back.
  useEffect(() => {
    if (!hasAccount) return;
    const ask = () => void syncNow(true);
    ask();
    window.addEventListener("online", ask);
    return () => window.removeEventListener("online", ask);
  }, [hasAccount, syncNow]);

  // While something is unsent, look again quietly; the store's backoff decides when
  // an event is actually sent again.
  useEffect(() => {
    if (sync.status !== "done" || !isUnfinished(sync.summary)) return;
    const timer = window.setTimeout(() => void syncNow(false), SYNC_RETRY_MS);
    return () => window.clearTimeout(timer);
  }, [sync, syncNow]);

  /** Runs a local change; a failure replaces the screen with its message. */
  const change = useCallback(
    async (work: () => Promise<Account | null>) => {
      try {
        setState({ status: "loaded", account: await work() });
      } catch (error) {
        setState(failed(error));
      }
    },
    [setState],
  );

  /** With a root secret this creates the account first; without, it only saves. */
  const save = useCallback(
    async (input: RegistrationInput, rootSecret: Hex | null) => {
      await change(async () => {
        if (rootSecret !== null) await service.create(rootSecret);
        return service.saveFirstProfile("masked", input);
      });
      // A new account syncs when it appears; a save on an existing one syncs here.
      if (rootSecret === null) await syncNow(true);
    },
    [service, change, syncNow],
  );

  /** A change to an existing profile: kept here first, then offered to the Keep. */
  const changeAndSync = useCallback(
    async (work: () => Promise<Account>) => {
      await change(work);
      await syncNow(true);
    },
    [change, syncNow],
  );
  const edit = useCallback(
    (kind: PersonaKind, wanted: ProfileChange) =>
      changeAndSync(() => service.changeProfile(kind, wanted)),
    [service, changeAndSync],
  );
  const setAvailability = useCallback(
    (kind: PersonaKind, wanted: AvailabilityChange) =>
      changeAndSync(() => service.changeAvailability(kind, wanted)),
    [service, changeAndSync],
  );
  /** The member gives a real name: the named persona gets its first coat of arms. */
  const raiseVisor = useCallback(
    (input: RegistrationInput) =>
      changeAndSync(() => service.saveFirstProfile("named", input)),
    [service, changeAndSync],
  );

  /** A restored device has its keys back; its history returns with the sync. */
  const restore = useCallback(
    (rootSecret: Hex) =>
      change(async () => {
        await service.create(rootSecret);
        return service.load();
      }),
    [service, change],
  );

  return {
    state,
    sync,
    save,
    edit,
    setAvailability,
    raiseVisor,
    restore,
    syncNow,
  };
}
