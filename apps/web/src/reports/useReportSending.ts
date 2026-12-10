import type { ReportForm } from "@gallants/protocol";
import { useCallback, useState } from "react";
import { visitorDeps } from "./visitorDeps.ts";
import { submitVisitorReport } from "./visitorReports.ts";

export type Sending =
  | { status: "idle" }
  | { status: "sending" }
  | { status: "failed" }
  | { status: "refused"; reason: string }
  | { status: "sent"; code: string };

/** Sending one Visitor's Report, and what became of it. */
export function useReportSending() {
  const [sending, setSending] = useState<Sending>({ status: "idle" });
  const send = useCallback(async (form: ReportForm, scope: string) => {
    setSending({ status: "sending" });
    try {
      const sent = await submitVisitorReport(form, scope, visitorDeps());
      setSending(
        sent.kind === "sent"
          ? { status: "sent", code: sent.code }
          : { status: "refused", reason: sent.reason },
      );
    } catch (error) {
      console.error("Report: could not be sent", error);
      setSending({ status: "failed" });
    }
  }, []);
  const reset = useCallback(() => setSending({ status: "idle" }), []);
  return { sending, send, reset };
}
