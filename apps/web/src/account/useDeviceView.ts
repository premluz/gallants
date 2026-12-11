import { useCallback, useEffect, useState } from "react";
import { accountService } from "./service.ts";

export type DeviceViewState<T> =
  | { status: "loading" }
  | { status: "no_account" }
  | { status: "failed"; message: string }
  | { status: "ready"; view: T };

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/**
 * A view of what this device holds, read once there is an account; each step `run`
 * takes is kept, then the view is read back. A step that fails is told and the view
 * stays. `load` must keep its identity across renders.
 */
export function useDeviceView<T>(load: () => Promise<T>) {
  const [state, setState] = useState<DeviceViewState<T>>({ status: "loading" });
  const [failed, setFailed] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      if ((await accountService().load()) === null) {
        return setState({ status: "no_account" });
      }
      setState({ status: "ready", view: await load() });
    } catch (error) {
      setState({ status: "failed", message: messageOf(error) });
    }
  }, [load]);

  useEffect(() => void reload(), [reload]);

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
