import type { Hex } from "@gallants/protocol";
import { useCallback, useEffect, useState } from "react";
import type { Account, AccountService } from "./accountService.ts";
import type { RegistrationInput } from "./profileFields.ts";

export type AccountState =
  | { status: "loading" }
  | { status: "failed"; message: string }
  | { status: "loaded"; account: Account | null };

function failed(error: unknown): AccountState {
  const message = error instanceof Error ? error.message : String(error);
  return { status: "failed", message };
}

export function useAccount(service: AccountService) {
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

  /** With a root secret this creates the account first; without, it only saves. */
  const save = useCallback(
    async (input: RegistrationInput, rootSecret: Hex | null) => {
      try {
        if (rootSecret !== null) await service.create(rootSecret);
        const account = await service.saveFirstProfile(input);
        setState({ status: "loaded", account });
      } catch (error) {
        setState(failed(error));
      }
    },
    [service],
  );

  /** A restored device has its keys back; its history returns with the first sync. */
  const restore = useCallback(
    async (rootSecret: Hex) => {
      try {
        await service.create(rootSecret);
        setState({ status: "loaded", account: await service.load() });
      } catch (error) {
        setState(failed(error));
      }
    },
    [service],
  );

  return { state, save, restore };
}
