// Interface text for the Chronicle, kept beside COPY until REQ-141 moves it into
// translation files. Every flow says what happens offline (PRIN-002).
import type { NoticeAbout, PostKind, Reaction } from "@gallants/protocol";
import type { ContactHint } from "./contactCheck.ts";

const KINDS: Readonly<Record<PostKind, string>> = {
  news: "News",
  member: "Member post",
};

const REACTIONS: Readonly<Record<Reaction, string>> = {
  thanks: "Thanks",
  support: "Support",
  celebrate: "Celebrate",
  seen: "Seen",
};

const HINTS: Readonly<Record<ContactHint, string>> = {
  phone:
    "This looks like a phone number. The Chronicle is read by the whole Circle: never post a person's contact details.",
  address:
    "This looks like an address. The Chronicle is read by the whole Circle: never post where a person lives.",
};

const NOTICES: Readonly<Record<NoticeAbout, string>> = {
  deed: "Deed done",
  call: "Gallants wanted",
};

export const CHRONICLE_COPY = {
  heading: "The Chronicle",
  intro:
    "News from the Order and your Circles, newest first. Everything here is kept on this device: you can read it and write offline, and what you write reaches your Circle with the next sync.",
  loading: "Opening the Chronicle",
  failed: "This device could not open the Chronicle",
  noAccount: "Make your coat of arms to read the Chronicle.",
  empty: "Nothing in the Chronicle yet.",
  order: "The Order",
  kinds: KINDS,
  reactions: REACTIONS,
  hints: HINTS,
  notices: NOTICES,
  notice: (count: number, craft: string, cell: string) =>
    `${count} × ${craft}, around ${cell}`,
  filters: { circle: "From", kind: "Kind", notices: "Notices" },
  composer: {
    heading: "Write to the Chronicle",
    where: "Where",
    kind: "Kind",
    body: "What to say",
    send: "Keep and send",
  },
  images: {
    pick: "Photos",
    hint: "Up to four. Location and every other detail are removed on this device before a photo is kept.",
    missing: "This photo reaches this device with the next sync.",
    failed: "This device could not show this photo.",
    label: (n: number, of: number) => `Photo ${n} of ${of}`,
  },
  marks: { pinned: "Pinned", urgent: "Urgent", edited: "Edited" },
  someone: "A member",
  deleted: "Deleted by its author.",
  edit: "Edit",
  save: "Save",
  cancel: "Cancel",
  remove: "Delete",
  removeTitle: "Delete this for everyone?",
  removeText:
    "It disappears from this device now and from every other device with the next sync. A marker stays to show something was deleted.",
  pin: "Pin",
  unpin: "Unpin",
  urgent: "Pin as urgent",
  comments: "Comments",
  comment: "Comment",
  commentBody: "Your comment",
  reactionsLabel: "Reactions",
} as const;
