import { type Coverage, fetchCoverage } from "@gallants/store";
import { useCallback, useEffect, useState } from "react";
import { keepUrl } from "../order.ts";
import { visitorDeps } from "./visitorDeps.ts";
import { type Feedback, sendFeedback } from "./visitorFeedback.ts";
import {
  addInformation,
  type Followed,
  followReport,
  NotAStatusCode,
  type Sent,
  withdrawReport,
} from "./visitorReports.ts";

export type CoverageState =
  | { status: "idle" }
  | { status: "looking" }
  | { status: "offline" }
  | { status: "found"; coverage: Coverage };

/** Which Chapters cover the picked area; asked again whenever the area changes. */
export function useCoverage(cell: string | null): CoverageState {
  const [state, setState] = useState<CoverageState>({ status: "idle" });
  useEffect(() => {
    if (cell === null) return setState({ status: "idle" });
    let isCurrent = true;
    setState({ status: "looking" });
    fetchCoverage(keepUrl(), cell).then(
      (coverage) => isCurrent && setState({ status: "found", coverage }),
      (error: unknown) => {
        console.error(
          "Report: the Keep did not say who covers the area",
          error,
        );
        if (isCurrent) setState({ status: "offline" });
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [cell]);
  return state;
}

export type FollowState =
  | { status: "loading" }
  | { status: "not_a_code" }
  | { status: "not_found" }
  | { status: "offline" }
  | { status: "found"; report: Followed };

export type ActionState = "idle" | "sending" | "failed";

/** A Report followed by its code, with the creator's two actions (REQ-081). */
export function useFollowedReport(code: string) {
  const [state, setState] = useState<FollowState>({ status: "loading" });
  const [action, setAction] = useState<ActionState>("idle");

  const reload = useCallback(async () => {
    try {
      const report = await followReport(code, { keep: keepUrl() });
      setState(
        report === null ? { status: "not_found" } : { status: "found", report },
      );
    } catch (error) {
      if (error instanceof NotAStatusCode) {
        return setState({ status: "not_a_code" });
      }
      console.error(
        "Report: the Keep could not be asked for the Report",
        error,
      );
      setState({ status: "offline" });
    }
  }, [code]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const act = useCallback(
    async (send: () => Promise<Sent>) => {
      setAction("sending");
      try {
        const sent = await send();
        setAction(sent.kind === "sent" ? "idle" : "failed");
      } catch (error) {
        console.error("Report: a follow-up could not be sent", error);
        setAction("failed");
      }
      await reload();
    },
    [reload],
  );

  return {
    state,
    action,
    reload,
    add: (info: string) => act(() => addInformation(code, info, visitorDeps())),
    withdraw: () => act(() => withdrawReport(code, visitorDeps())),
    feedback: (given: Feedback) =>
      act(() => sendFeedback(code, given, visitorDeps())),
  };
}
