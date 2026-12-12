// Interface text for moderation, kept beside COPY until REQ-141 moves it into
// translation files. The glossary names no knightly term for flags or sanctions, so
// they are plain words. Every flow says what happens offline (PRIN-002).
import type { FlagReason, SanctionKind } from "@gallants/protocol";
import type { TargetKind } from "../store/moderationMessages.ts";

const REASONS: Readonly<Record<FlagReason, string>> = {
  harm: "Harmful or abusive",
  spam: "Spam",
  privacy: "Shares someone's private details",
  other: "Something else",
};

const KINDS: Readonly<Record<SanctionKind, string>> = {
  warning: "Warning",
  suspension: "Suspension",
  expulsion: "Expulsion",
};

const TARGETS: Readonly<Record<TargetKind, string>> = {
  post: "Chronicle post",
  comment: "Comment",
  quest: "Quest",
  muster: "Muster",
  member: "Member",
  unknown: "Something this device does not hold",
};

export const MODERATION_COPY = {
  tab: "Moderation",
  heading: "Moderation",
  intro:
    "Flags, removals and sanctions in your Circles. Everything here is kept on this device: you can work the queue offline, and each step reaches your Circle with the next sync. Until the Keep accepts a step it shows as pending.",
  loading: "Opening moderation",
  failed: "This device could not open moderation",
  noAccount: "Make your coat of arms to see moderation.",
  pending: "Pending: sent with the next sync",
  reasons: REASONS,
  kinds: KINDS,
  targets: TARGETS,
  removedText: "Its words are gone.",
  flag: {
    open: "Flag",
    heading: "Flag this to the Wardens and Stewards",
    hint: "Only Wardens and Stewards read a flag, and the member you flag never learns who flagged them.",
    reason: "Why",
    note: "Anything they should know (optional)",
    send: "Send flag",
    cancel: "Cancel",
  },
  queue: {
    heading: "Queue",
    empty: "No open flags.",
    flags: (count: number) => (count === 1 ? "1 flag" : `${count} flags`),
    reason: "Reason, read by the Circle's Wardens and Stewards",
    dismiss: "Dismiss",
    remove: "Remove",
    removeHint:
      "Removing erases the item's words on every device and in the Keep. The author sees that a Warden removed it, and why.",
    sanction: "Sanction the author",
  },
  sanction: {
    heading: "Sanctions",
    empty: "No sanctions.",
    kind: "Kind",
    days: "Days of suspension",
    reason: "Reason, read by the member",
    impose: "Impose",
    until: (date: string) => `Until ${date}`,
    by: (name: string) => `On ${name}`,
    appealHeading: "Appeal",
    appealText: "Your case, read by the Circle's Stewards",
    appeal: "Send appeal",
    appealed: (text: string) => `Appealed: ${text}`,
    review: "Reason for the decision, read by the member",
    uphold: "Uphold",
    lift: "Lift",
    upheld: (reason: string) => `Upheld: ${reason}`,
    lifted: (reason: string) => `Lifted: ${reason}`,
    awaits:
      "This appeal waits: no other Steward of this Circle can review it, because a Steward never reviews their own sanction.",
  },
  removals: {
    heading: "Removed by a Warden",
    item: (what: string, reason: string) => `${what} removed: ${reason}`,
  },
  raised: {
    heading: "Your flags",
    open: "Open",
    closed: "Handled",
  },
} as const;
