import { useCallback, useEffect, useState } from "react";
import { accountService, chronicleService } from "../account/service.ts";
import type { ChronicleView } from "../store/chronicleMessages.ts";

export type ChronicleState =
  | { status: "loading" }
  | { status: "no_account" }
  | { status: "failed"; message: string }
  | { status: "ready"; view: ChronicleView };

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** The Chronicle as this device holds it; each step is kept, then read back. */
export function useChronicle() {
  const [state, setState] = useState<ChronicleState>({ status: "loading" });
  const [failed, setFailed] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      if ((await accountService().load()) === null) {
        return setState({ status: "no_account" });
      }
      setState({ status: "ready", view: await chronicleService().view() });
    } catch (error) {
      setState({ status: "failed", message: messageOf(error) });
    }
  }, []);

  useEffect(() => void reload(), [reload]);

  /** A step that could not be kept is told, and the feed stays. */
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

  return { state, failed, run };
}
