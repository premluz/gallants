// Which events raise which notification, how urgent it is, and the clocked conditions'
// constants (ADR-029, decision 2). The device reads it to raise notifications and the
// Keep to decide whom to wake, so both answer from one table.
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../schemas.ts";

export const NOTIFICATION_TYPES = [
  "summons",
  "summons_expiring",
  "summons_confirmed",
  "summons_released",
  "report_info",
  "report_status",
  "report_new",
  "call_waiting",
  "news_urgent",
  "muster_reminder",
  "quest_update",
  "membership",
  "role",
  "sanction",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
export type Urgency = "high" | "normal";

export const URGENCY: Readonly<Record<NotificationType, Urgency>> = {
  summons: "high",
  summons_expiring: "high",
  summons_confirmed: "high",
  summons_released: "normal",
  report_info: "normal",
  report_status: "normal",
  report_new: "high",
  call_waiting: "high",
  news_urgent: "high",
  muster_reminder: "normal",
  quest_update: "normal",
  membership: "normal",
  role: "normal",
  sanction: "normal",
};

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
/** A Summons warns this long before its `reply_by`. */
export const SUMMONS_WARNING_MS = 15 * MINUTE_MS;
/** An open Call with no accepted Summons for this long is waiting. */
export const CALL_WAIT_MS = 30 * MINUTE_MS;
/** A Muster reminds its attendees this long before it starts, once for each. */
export const MUSTER_LEADS_MS: readonly number[] = [24 * HOUR_MS, HOUR_MS];

/** The types a clock raises; no event names them. */
export const CLOCKED_TYPES: readonly NotificationType[] = [
  "summons_expiring",
  "call_waiting",
  "muster_reminder",
];

const BY_EVENT: Readonly<Record<string, NotificationType>> = {
  [EVENT.summonsSent]: "summons",
  [EVENT.summonsConfirmed]: "summons_confirmed",
  [EVENT.summonsWithdrawn]: "summons_released",
  [EVENT.reportInfoRequested]: "report_info",
  [EVENT.reportReviewStarted]: "report_status",
  [EVENT.reportQualified]: "report_status",
  [EVENT.reportMerged]: "report_status",
  [EVENT.reportReferred]: "report_status",
  [EVENT.reportRejected]: "report_status",
  [EVENT.reportTransferred]: "report_status",
  [EVENT.reportSubmitted]: "report_new",
  [EVENT.postPinned]: "news_urgent",
  [EVENT.questUpdate]: "quest_update",
  [EVENT.questEdited]: "quest_update",
  [EVENT.musterEdited]: "quest_update",
  [EVENT.musterCancelled]: "quest_update",
  [EVENT.membershipAdmitted]: "membership",
  [EVENT.membershipRemoved]: "membership",
  [EVENT.roleGranted]: "role",
  [EVENT.roleRevoked]: "role",
  [EVENT.sanctionImposed]: "sanction",
  [EVENT.sanctionReviewed]: "sanction",
};

/** The type an event raises, or null; a pin raises one only when marked urgent. */
export function notificationTypeOf(
  event: SignedEvent,
): NotificationType | null {
  const type = BY_EVENT[event.header.type] ?? null;
  if (type !== "news_urgent") return type;
  const payload = event.payload;
  return payload?.pinned === true && payload.urgent === true ? type : null;
}

export const isNotificationType = (value: unknown): value is NotificationType =>
  NOTIFICATION_TYPES.some((type) => type === value);
