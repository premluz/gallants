// Interface text for the audit log, export and overview, kept beside COPY until REQ-141
// moves it into translation files. Each event type has its name in the knightly
// convention (ADR-028, decision 7). Every flow says what happens offline (PRIN-002).
import type { EVENT } from "@gallants/protocol";

type EventType = (typeof EVENT)[keyof typeof EVENT];

const EVENT_NAMES: Readonly<Record<EventType, string>> = {
  "profile.set": "Coat of arms changed",
  "skill.set": "Craft list changed",
  "role.granted": "Role granted",
  "role.revoked": "Role revoked",
  "circle.recognized": "Circle recognized",
  "charter.set": "Charter changed",
  "membership.joined": "Asked to join",
  "membership.admitted": "Admitted",
  "membership.left": "Left the Circle",
  "membership.removed": "Removed from the Circle",
  "vouch.given": "Accolade given",
  "assist.agreed": "Fellowship agreed to assist",
  "report.submitted": "Report submitted",
  "report.review_started": "Report review started",
  "report.info_requested": "Report: more asked",
  "report.info_added": "Report: more added",
  "report.qualified": "Report qualified",
  "report.merged": "Report merged",
  "report.referred": "Report referred",
  "report.rejected": "Report declined",
  "report.withdrawn": "Report withdrawn",
  "report.assessed": "Report assessed",
  "report.transferred": "Report transferred",
  "report.feedback": "Report feedback",
  "call.opened": "Call for Aid opened",
  "call.closed": "Call for Aid closed",
  "craft.confirmed": "Craft confirmed",
  "summons.sent": "Summons sent",
  "summons.accepted": "Summons accepted",
  "summons.declined": "Summons declined",
  "summons.withdrawn": "Summons withdrawn",
  "summons.confirmed": "Summons confirmed",
  "summons.note": "Summons note",
  "summons.done": "Summons done",
  "deed.recorded": "Deed recorded",
  "post.published": "Chronicle post",
  "post.edited": "Chronicle post edited",
  "post.pinned": "Chronicle post pinned",
  "comment.added": "Comment",
  "comment.edited": "Comment edited",
  "reaction.set": "Reaction",
  "notice.posted": "Chronicle notice",
  "quest.proposed": "Quest proposed",
  "quest.published": "Quest published",
  "quest.organizer": "Quest organizer named",
  "quest.edited": "Quest edited",
  "quest.joined": "Quest joined",
  "quest.update": "Quest update",
  "quest.closed": "Quest closed",
  "muster.proposed": "Muster proposed",
  "muster.published": "Muster published",
  "muster.edited": "Muster edited",
  "muster.answered": "Muster answered",
  "muster.placed": "Muster place set",
  "muster.cancelled": "Muster cancelled",
  "flag.raised": "Flag raised",
  "flag.dismissed": "Flags dismissed",
  "content.removed": "Removed by a Warden",
  "sanction.imposed": "Sanction imposed",
  "sanction.appealed": "Sanction appealed",
  "sanction.reviewed": "Appeal reviewed",
  "event.redacted": "Deleted by its author",
};

const isEventType = (type: string): type is EventType =>
  Object.hasOwn(EVENT_NAMES, type);

/** A type this version does not know is shown as it is signed. */
export function eventName(type: string): string {
  return isEventType(type) ? EVENT_NAMES[type] : type;
}

export const AUDIT_COPY = {
  tab: "Audit log",
  heading: "Audit log",
  intro:
    "Who did what in the Circles you steward, and to whom the Keep first delivered each restricted event. The log shows what happened, never what anyone wrote. It is kept on this device: offline it shows what last synced.",
  loading: "Opening the audit log",
  failed: "This device could not open the audit log",
  noAccount: "Make your coat of arms to see the audit log.",
  none: "You hold no role that reads an audit log.",
  synced: (when: string) => `Last synced ${when}`,
  neverSynced: "Not synced yet",
  sync: "Sync the log",
  exportLabel: "Export the Circle",
  exportHint:
    "One file of every event this device holds in full, plus the log. Moving a Circle with its restricted events stays the Keep operator's restore.",
  empty: "Nothing in the log matches.",
  filters: {
    who: "Who",
    what: "What",
    since: "Since",
    entity: "Item",
    anyone: "Anyone",
    anything: "Anything",
    anytime: "Any time",
    days: (days: number) =>
      days === 1 ? "The last day" : `The last ${days} days`,
  },
  someone: "Someone this device has no card for",
  deliveredTo: (names: string) => `Delivered to ${names}`,
  overview: {
    heading: "Overview",
    fewer: "fewer than 5",
    reports: "Reports by state",
    firstAssessment: "Median time to first assessment",
    callsClosed: "Calls for Aid closed",
    gallants: "Gallants with a Deed in 30 days",
    hours: (hours: number) => `${hours} h`,
    keepCounts:
      "Time from Call to confirmed Summons, and Calls with a Deed, need Summons this device cannot read. The Keep is to count them (Q-038).",
  },
} as const;
