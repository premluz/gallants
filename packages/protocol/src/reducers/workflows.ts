import { EVENT } from "../schemas.ts";
import type { Machine } from "./machine.ts";

const IN_REVIEW = ["in_review"];
const SENT = ["sent"];

/** The Report workflow of SPEC-008. */
export const REPORT_MACHINE: Machine = {
  subjectField: null,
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
      by: "creator",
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
  },
};

/** A Summons as far as SPEC-009 defines it; expiry needs a Keep clock and comes in r1. */
export const SUMMONS_MACHINE: Machine = {
  subjectField: "gallant",
  steps: {
    [EVENT.summonsSent]: { from: [], to: "sent", by: "dispatch_calls" },
    [EVENT.summonsAccepted]: { from: SENT, to: "accepted", by: "subject" },
    [EVENT.summonsDeclined]: { from: SENT, to: "declined", by: "subject" },
    [EVENT.summonsWithdrawn]: {
      from: SENT,
      to: "withdrawn",
      by: "dispatch_calls",
    },
  },
};
