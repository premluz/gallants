// A Circle's Summonses as the store worker sends them (ADR-023, decisions 8 to 13).
// Parsed like every other answer of the worker.
import {
  type Hex,
  isHex128,
  isHex256,
  type SummonsNote,
  type SummonsStatus,
} from "@gallants/protocol";
import { isRecord } from "./messages.ts";

type Fields = { [field: string]: string };

/**
 * A Summons as this device may read it: every one for a Marshal, a Gallant's own.
 * One whose sending event was redacted names nobody and is left out.
 */
export type SummonsView = {
  entity: Hex;
  status: SummonsStatus;
  /** The Marshal who sent it. */
  creator: Hex;
  /** The Gallant it summons. */
  subject: Hex;
  call: Hex;
  /** The assisting Fellowship's scope the Gallant was summoned from, or null. */
  fellowship: string | null;
  /** All the Gallant reads before accepting (REQ-080). */
  summary: Fields;
  /** The Marshal's clock; past it the Summons is shown as expired. */
  replyBy: number;
  sent: number;
  /** Its place among the Circle's acceptances; null until accepted. */
  turn: number | null;
  contact: string | null;
  /** The address and contact, once a Marshal confirmed. */
  brief: Fields | null;
  notes: SummonsNote[];
  doneNote: string | null;
  deed: Hex | null;
  /** An event of it recorded on this device has not reached the Keep yet. */
  isWaiting: boolean;
};

const STATUSES: readonly SummonsStatus[] = [
  "sent",
  "accepted",
  "confirmed",
  "done",
  "declined",
  "withdrawn",
];

function fail(what: string): never {
  throw new Error(`store client: the worker sent a malformed ${what}`);
}

function texts(value: unknown, what: string): Fields {
  if (!isRecord(value)) fail(what);
  const out: Fields = {};
  for (const [field, text] of Object.entries(value)) {
    if (typeof text !== "string") fail(`${what} field ${field}`);
    out[field] = text;
  }
  return out;
}

const textOrNull = (value: unknown, what: string): string | null =>
  value === null || typeof value === "string" ? value : fail(what);

function parseNote(value: unknown): SummonsNote {
  if (!isRecord(value)) fail("Summons note");
  const { id, author, at, text } = value;
  if (!isHex256(id) || !isHex256(author)) fail("Summons note");
  if (typeof at !== "number" || typeof text !== "string") fail("Summons note");
  return { id, author, at, text };
}

function statusOf(value: unknown): SummonsStatus {
  return STATUSES.find((status) => status === value) ?? fail("Summons status");
}

export function parseSummons(value: unknown): SummonsView {
  if (!isRecord(value)) fail("Summons");
  const { entity, creator, subject, call, replyBy, sent, turn, notes } = value;
  if (!isHex128(entity) || !isHex128(call)) fail("Summons");
  if (!isHex256(creator) || !isHex256(subject)) fail("Summons");
  if (typeof replyBy !== "number" || typeof sent !== "number") fail("Summons");
  if (turn !== null && typeof turn !== "number") fail("Summons turn");
  if (!Array.isArray(notes)) fail("Summons notes");
  const { deed, brief, isWaiting } = value;
  if (typeof isWaiting !== "boolean") fail("Summons waiting mark");
  return {
    entity,
    status: statusOf(value.status),
    creator,
    subject,
    call,
    fellowship: textOrNull(value.fellowship, "Summons Fellowship"),
    summary: texts(value.summary, "Summons summary"),
    replyBy,
    sent,
    turn,
    contact: textOrNull(value.contact, "released contact"),
    brief: brief === null ? null : texts(brief, "Summons brief"),
    notes: notes.map(parseNote),
    doneNote: textOrNull(value.doneNote, "Summons done note"),
    deed: deed === null ? null : isHex128(deed) ? deed : fail("Deed id"),
    isWaiting,
  };
}
