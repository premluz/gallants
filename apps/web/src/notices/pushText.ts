// What a browser shows for a wake (ADR-029, decision 7). A web push is always shown, and
// the service worker cannot open the store, so each type has one fixed text with no
// name, place or Circle in it; opening it syncs and shows the detail.
import type { NotificationType } from "@gallants/protocol";

export const PUSH_TITLE = "Gallants";

export const PUSH_TEXT: Readonly<Record<NotificationType, string>> = {
  summons: "A Summons is waiting for you",
  summons_expiring: "A Summons for you is about to expire",
  summons_confirmed: "Your Summons is confirmed",
  summons_released: "A Summons for you was withdrawn",
  report_info: "A Warden asks about a Report",
  report_status: "A Report of yours has news",
  report_new: "A new Report waits for a Warden",
  call_waiting: "A Call for Aid is still waiting",
  news_urgent: "Urgent news in a Circle",
  muster_reminder: "A Muster you attend is coming up",
  quest_update: "A Quest you follow has news",
  membership: "Your membership changed",
  role: "Your role changed",
  sanction: "There is a moderation decision for you",
};

/** Where opening a wake leads: the notifications tab, which syncs on open. */
export const PUSH_OPENS = "/#notifications";
