import { useCallback, useEffect, useState } from "react";
import { accountService, dispatchService } from "../account/service.ts";
import type { MySummons } from "./dispatchService.ts";

export type MineState =
  | { status: "loading" }
  | { status: "no_account" }
  | { status: "failed"; message: string }
  | { status: "ready"; items: MySummons[] };

export type SyncOutcome = "idle" | "syncing" | "done" | "failed";

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** An answer leaves the device, and a confirmation arrives, only with a sync. */
function useSync(reload: () => Promise<void>) {
  const [sync, setSync] = useState<SyncOutcome>("idle");
  const syncNow = useCallback(async () => {
    setSync("syncing");
    try {
      const { summary } = await accountService().sync(true);
      setSync(summary.failed === null ? "done" : "failed");
    } catch (error) {
      console.error("Summons: the sync could not run", error);
      setSync("failed");
    }
    await reload();
  }, [reload]);
  return { sync, syncNow };
}

/** The Summonses of this device's personas; each step is kept, then read back. */
export function useMySummonses() {
  const [state, setState] = useState<MineState>({ status: "loading" });
  const [failed, setFailed] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      if ((await accountService().load()) === null) {
        return setState({ status: "no_account" });
      }
      const items = await dispatchService().mine();
      setState({ status: "ready", items });
    } catch (error) {
      setState({ status: "failed", message: messageOf(error) });
    }
  }, []);

  useEffect(() => void reload(), [reload]);

  /** A step that could not be kept is told, and the list stays. */
  const run = useCallback(
    async (work: () => Promise<unknown>) => {
      setFailed(null);
      try {
        await work();
      } catch (error) {
        setFailed(messageOf(error));
      }
      await reload();
    },
    [reload],
  );

  return { state, failed, run, ...useSync(reload) };
}
