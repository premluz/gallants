// Interface text for dispatch, kept beside COPY until REQ-141 moves it into
// translation files. Every flow says what happens offline (PRIN-002).
import type { ExcludeReason, Relaxable, Signal } from "@gallants/protocol";
import type { Shown } from "./dispatchRules.ts";

const STATES: Readonly<Record<Shown, string>> = {
  sent: "Waiting for an answer",
  expired: "No answer in time",
  accepted: "Accepted, waiting for a Marshal's device",
  confirmed: "Confirmed",
  done: "Help given",
  declined: "Declined",
  withdrawn: "Withdrawn by a Marshal",
  superseded: "Released: another Gallant was confirmed first",
};

const SIGNALS: Readonly<Record<Signal, string>> = {
  distance: "distance",
  craft_level: "craft level",
  language: "shared language",
  available_now: "available now",
  available_today: "free today",
  recent_load: "recent Summons",
  reliability: "answers and completes",
};

const REASONS: Readonly<Record<ExcludeReason, string>> = {
  missing_craft: "lacks a craft the Call needs",
  unconfirmed_craft: "a regulated craft is unconfirmed",
  not_a_gallant: "not yet a Gallant",
  masked: "visor down",
  away: "away",
  unavailable: "not available now",
  no_area: "no area on the card",
  out_of_reach: "too far",
  already_summoned: "already summoned to this Call",
  sanctioned: "under a sanction",
};

const RELAX: Readonly<Record<Relaxable, string>> = {
  out_of_reach: "Include members further away",
  unavailable: "Include members not available now",
};

export const DISPATCH_COPY = {
  open: (count: number) => `Dispatch console (${count} open)`,
  heading: "Dispatch console",
  intro:
    "Calls for Aid of this Chapter. It works offline: candidates come from the roster this device has synced, and each Summons, confirmation and closure is kept here and sent when the device next syncs.",
  none: "No Calls for Aid have reached this device.",
  back: "Back to the Chapter",
  backToList: "All Calls",
  callState: {
    open: (taken: number, needed: number) =>
      `Open · ${taken} of ${needed} confirmed`,
    closed: (outcome: string) => `Closed: ${outcome}`,
    unassigned: "nobody confirmed for over an hour",
  },
  fields: { cell: "Area", language: "Language" },
  summary: {
    crafts: "Crafts needed",
    cell: "Area",
    when: "When",
    when_detail: "When, in detail",
    urgency: "Urgency",
    sensitive: "Sensitive",
  } as Readonly<Record<string, string>>,
  outcomes: { done: "Help given", cancelled: "Cancelled", unmet: "Unmet" },
  candidates: {
    heading: "Candidates",
    list: "Candidates",
    none: "Nobody on this device's roster matches. Relax a filter or sync.",
    score: (points: number) => `Score ${points}`,
    bands: ["same area", "neighbouring area", "further away"],
    farthest: "How far to look",
    farthestOptions: [
      "The same area only",
      "The same and neighbouring areas",
      "Any distance",
    ],
    beyond: (count: number) =>
      count === 1
        ? "1 candidate further away is not shown."
        : `${count} candidates further away are not shown.`,
    signals: SIGNALS,
    summon: (name: string) => `Summon ${name}`,
    summonFirst: (count: number) => `Summon the first ${count}`,
    summonFirstHint:
      "One Summons each, for the places nobody is summoned for yet. Kept on this device and sent at the next sync.",
    excluded: (count: number) => `${count} members left out`,
    excludedList: "Members left out",
    reasons: REASONS,
    relax: RELAX,
    lent: "Include members of assisting Fellowships",
    lentSensitive:
      "A sensitive Call goes only to this Chapter's own named Gallants.",
    fromFellowship: "from an assisting Fellowship",
  },
  assist: {
    heading: "Assisting Chapters",
    intro:
      "Agree to assist a Chapter and its Marshals read this Fellowship's roster and may summon its members. It works offline: the agreement is kept on this device and reaches the Keep at the next sync. Ending it stops both.",
    list: "Chapters this Fellowship assists",
    none: "This Fellowship assists no Chapter.",
    code: "Chapter's Circle code",
    agree: "Agree to assist",
    bad: "This is not another Chapter's Circle code.",
    end: "End",
    byYou: "Agreed by you",
    byAnother: "Agreed by another Steward, who alone can end it",
    chapterHeading: "Assisting Fellowships",
    chapterText:
      "A Fellowship's Steward can agree to assist this Chapter. Give them this code. Works offline: it is read from this device.",
    chapterCode: "This Chapter's Circle code",
    lent: (count: number) =>
      `${count} assisting Fellowships have reached this device.`,
  },
  summonses: {
    heading: "Summons sent",
    list: "Summons sent",
    none: "No Summons sent for this Call yet.",
    states: STATES,
    replyBy: (when: string) => `answer by ${when}`,
    contact: (contact: string) => `released contact: ${contact}`,
    doneNote: (note: string) => `said: ${note}`,
    deed: "Deed recorded",
    waiting: "not yet sent to the Keep; it goes when this device next syncs",
    withdraw: (name: string) => `Withdraw the Summons to ${name}`,
    confirm: (name: string) => `Confirm ${name}`,
    recordDeed: (name: string) => `Record the Deed of ${name}`,
    open: (name: string) => `Notes with ${name}`,
    automatic:
      "Your device confirms an acceptance and records a Deed by itself when it next syncs. Another Marshal may do either by hand.",
  },
  notes: {
    heading: "Notes",
    none: "No notes yet.",
    label: "Note",
    missing: "Write the note.",
    send: "Send the note",
    you: "you",
    marshal: "Marshal",
    gallant: "Gallant",
  },
  close: {
    heading: "Close the Call",
    outcome: "Outcome",
    submit: "Close the Call",
  },
  mine: {
    heading: "Your Summons",
    intro:
      "A Marshal asks whether you can help. It works offline: your answer is kept on this device and sent on the next sync. The address reaches you after a Marshal's device has confirmed you, which takes one more sync.",
    none: "No Summons has reached this device.",
    list: "Your Summons",
    from: (circle: string) => `From ${circle}`,
    fromAssisted: "From a Chapter your Fellowship assists",
    contact: "Contact to release",
    contactHint:
      "Optional. For example a phone number. Marshals of the Chapter read it.",
    accept: "Accept",
    decline: "Decline",
    declineAfter: "Step back",
    brief: "Where to go",
    done: "Mark the help as done",
    doneNote: "Note for the Marshal",
    thanks: "Thank you. You were not needed in the end and are released.",
    failedTitle: "That step could not be kept",
  },
  feedback: {
    heading: "Did help arrive?",
    hint: "Your answer goes to the Chapter. It needs a connection.",
    yes: "Yes, help arrived",
    no: "No, not yet",
    note: "Anything to add",
  },
  failedTitle: "That step could not be kept",
} as const;
