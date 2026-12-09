import type { Hex, PersonaKind } from "@gallants/protocol";
import { useCallback, useEffect, useState } from "react";
import { accountService, circleService } from "../account/service.ts";
import type { CircleView } from "../store/circleMessages.ts";
import type { SyncSummary } from "../store/messages.ts";
import type { CircleEntry } from "./circleService.ts";

export type CirclesState =
  | { status: "loading" }
  | { status: "failed"; message: string }
  | { status: "no_account" }
  | {
      status: "ready";
      entries: CircleEntry[];
      keys: Record<PersonaKind, Hex>;
    };

export type CircleSync =
  | { status: "idle" }
  | { status: "syncing" }
  | { status: "done"; summary: SyncSummary };

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** The Circles of both personas, and a sync that brings recognitions and admissions. */
export function useCircles() {
  const [state, setState] = useState<CirclesState>({ status: "loading" });
  const [sync, setSync] = useState<CircleSync>({ status: "idle" });

  const reload = useCallback(async () => {
    try {
      const account = await accountService().load();
      if (account === null) return setState({ status: "no_account" });
      const entries = await circleService().list();
      const keys = { named: account.named.key, masked: account.masked.key };
      setState({ status: "ready", entries, keys });
    } catch (error) {
      setState({ status: "failed", message: messageOf(error) });
    }
  }, []);

  useEffect(() => void reload(), [reload]);

  const syncNow = useCallback(async () => {
    setSync({ status: "syncing" });
    try {
      const { summary } = await accountService().sync(true);
      setSync({ status: "done", summary });
      await reload();
    } catch (error) {
      setState({ status: "failed", message: messageOf(error) });
    }
  }, [reload]);

  /** A local change, then the list again; a failure replaces the screen. */
  const run = useCallback(
    async (work: () => Promise<unknown>) => {
      try {
        await work();
        await reload();
      } catch (error) {
        setState({ status: "failed", message: messageOf(error) });
      }
    },
    [reload],
  );

  return { state, sync, syncNow, run };
}

export type ViewState =
  | { status: "loading" }
  | { status: "failed"; message: string }
  | { status: "ready"; view: CircleView };

/** One Circle's page; each action is kept locally and the page reads it back. */
export function useCircleView(scope: string) {
  const [state, setState] = useState<ViewState>({ status: "loading" });
  const reload = useCallback(async () => {
    try {
      setState({ status: "ready", view: await circleService().view(scope) });
    } catch (error) {
      setState({ status: "failed", message: messageOf(error) });
    }
  }, [scope]);
  useEffect(() => void reload(), [reload]);

  const act = useCallback(
    async (work: () => Promise<unknown>) => {
      try {
        await work();
        await reload();
      } catch (error) {
        setState({ status: "failed", message: messageOf(error) });
      }
    },
    [reload],
  );
  return { state, reload, act };
}
