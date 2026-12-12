// The notifications' words (ADR-029), in the knightly convention.
import type { NotificationType } from "@gallants/protocol";
import type { Setting } from "./noticePrefs.ts";
import { PUSH_TEXT } from "./pushText.ts";

export const NOTICE_COPY = {
  tab: "Notifications",
  heading: "Notifications",
  intro:
    "What needs you, from what this device holds. Offline you still see everything already synced, and reminders keep their time; new ones come with the next sync or wake.",
  loading: "Reading your notifications",
  failed: "This device could not read your notifications",
  noAccount: "Make your coat of arms to get notifications.",
  none: "Nothing needs you.",
  sync: "Check for new",
  markRead: "Mark all read",
  unread: "New",
  /** A list entry says only the type, as the wake does; the screens give the detail. */
  text: PUSH_TEXT satisfies Readonly<Record<NotificationType, string>>,
  where: (circle: string) => `In ${circle}`,
  inOrder: "In the Order",
  badge: (count: number) => (count > 99 ? "99+" : String(count)),
  prefs: {
    heading: "What reaches you",
    hint: "Kept on this device only. Off hides a type in that Circle; quiet keeps it without sound or alert.",
    circle: "Circle",
    settings: { on: "On", quiet: "Quiet", off: "Off" } satisfies Record<
      Setting,
      string
    >,
    noCircles: "Join a Circle to choose per Circle.",
  },
  quiet: {
    heading: "Quiet hours",
    hint: "A daily window, in this device's time, when notifications arrive without sound or alert.",
    isOn: "Use quiet hours",
    start: "From",
    end: "Until",
    summons: "A Summons may break quiet hours",
  },
  push: {
    heading: "Wake this device",
    hint: "Lets the Keep wake this device when something new needs you. A wake carries only its type, never a name or a place.",
    isOn: "Push notifications",
    link: "With push on, the Keep holds one address for this device for both of your personas, so it could tell they share a device. Leave push off to avoid that: you still get every notification when you open the app.",
    offline:
      "Turning push on or off needs a connection to the Keep; your choice is kept and sent once you are online.",
    unsupported: "This browser cannot receive push notifications.",
    denied:
      "Notifications are blocked for this site in the browser's settings.",
  },
} as const;
