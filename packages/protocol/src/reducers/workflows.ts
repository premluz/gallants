import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../schemas.ts";
import type { Entities, Machine } from "./machine.ts";

const IN_REVIEW = ["in_review"];
const QUALIFIED = ["qualified"];
const BEFORE_A_DECISION = ["submitted", "in_review", "needs_info"];

/** States a Report can no longer be merged into (ADR-022, decision 5). */
const GONE = ["merged", "withdrawn", "rejected", "transferred"];

function mergesIntoAStandingReport(
  event: SignedEvent,
  reports: Entities,
): boolean {
  const into = event.payload?.into;
  if (typeof into !== "string" || into === event.header.entity) return false;
  const target = reports.get(into);
  return target !== undefined && !GONE.includes(target.status);
}

/**
 * The Report workflow of SPEC-008. A Report passed on from another scope names its
 * reporter, who may then do what its creator may (ADR-022, decision 7).
 */
export const REPORT_MACHINE: Machine = {
  subjectField: "reporter",
  steps: {
    [EVENT.reportSubmitted]: { from: [], to: "submitted", by: "anyone" },
    [EVENT.reportReviewStarted]: {
      from: ["submitted"],
      to: "in_review",
      by: "qualify_reports",
    },
    [EVENT.reportInfoRequested]: {
      from: IN_REVIEW,
      to: "needs_info",
      by: "qualify_reports",
    },
    [EVENT.reportInfoAdded]: {
      from: ["needs_info"],
      to: "in_review",
      by: "creator_or_subject",
      // Unasked information is kept without moving the Report (ADR-021, decision 8).
      stay: ["submitted", "in_review"],
    },
    [EVENT.reportQualified]: {
      from: IN_REVIEW,
      to: "qualified",
      by: "qualify_reports",
    },
    [EVENT.reportMerged]: {
      from: IN_REVIEW,
      to: "merged",
      by: "qualify_reports",
      needs: mergesIntoAStandingReport,
    },
    // Wardens' corrections and marks; the state stays (ADR-022, decision 1).
    [EVENT.reportAssessed]: {
      from: IN_REVIEW,
      to: "in_review",
      by: "qualify_reports",
    },
    [EVENT.reportTransferred]: {
      from: IN_REVIEW,
      to: "transferred",
      by: "qualify_reports",
    },
    [EVENT.reportReferred]: {
      from: IN_REVIEW,
      to: "referred",
      by: "qualify_reports",
    },
    [EVENT.reportRejected]: {
      from: IN_REVIEW,
      to: "rejected",
      by: "qualify_reports",
    },
    // Whether help arrived, through the private link (ADR-023, decision 13).
    [EVENT.reportFeedback]: {
      from: QUALIFIED,
      to: "qualified",
      by: "creator_or_subject",
    },
    [EVENT.reportWithdrawn]: {
      from: BEFORE_A_DECISION,
      to: "withdrawn",
      by: "creator_or_subject",
    },
  },
};
