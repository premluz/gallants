// Quests and Musters as the store worker sends them (ADR-026), parsed like every other
// answer of the worker: a malformed one fails loudly.
import {
  type Hex,
  isHex128,
  isHex256,
  isMusterAnswer,
  LISTING_KINDS,
  type Listing,
  type MusterAnswer,
} from "@gallants/protocol";
import { isRecord } from "./messages.ts";

/** Where this device's persona stands: holding a place, waiting, or neither. */
export type Seat = "place" | "waiting" | null;

/** A Quest or Muster as a device shows it; an unpublished one only to who acts on it. */
export type QuestItem = Listing & {
  /** The proposal, which a flag or a Warden's removal names (ADR-028). */
  event: Hex;
  ends: number | null;
  /** The Muster's IANA zone; null for a Quest. */
  zone: string | null;
  /** A Muster's Quest, or null. */
  quest: Hex | null;
  capacity: number;
  published: boolean;
  listed: boolean;
  asked: boolean;
  /** A closed Quest's outcome. */
  outcome: string | null;
  cancelled: boolean;
  isOrganizer: boolean;
  places: number;
  waiting: number;
  seat: Seat;
  /** The persona's answer to a Muster. */
  answer: MusterAnswer | null;
  /** The exact place, only where this persona may be shown it (decision 7). */
  place: { address: string; point: string } | null;
  /** What a write about the item must come after in protocol order. */
  lamport: number;
};

/** What this device's persona in a Circle may do with Quests, by the same table. */
export type QuestRights = {
  scope: string;
  name: string;
  persona: Hex;
  /** The persona's area, the cell distances are measured from; null if none. */
  cell: string | null;
  mayPropose: boolean;
  proposeGrant: Hex | null;
  /** A Squire joins as a member, without a grant (ADR-026, decision 6). */
  mayJoin: boolean;
  joinGrant: Hex | null;
  /** `manage_members`: publishes, and sees what waits to be published. */
  stewardGrant: Hex | null;
};

export type QuestsView = { items: QuestItem[]; scopes: QuestRights[] };

export function fail(what: string): never {
  throw new Error(`store client: the worker sent a malformed ${what}`);
}

export const flag = (value: unknown, what: string): boolean =>
  typeof value === "boolean" ? value : fail(what);
export const num = (value: unknown, what: string): number =>
  typeof value === "number" ? value : fail(what);
export const str = (value: unknown, what: string): string =>
  typeof value === "string" ? value : fail(what);
export const list = (value: unknown, what: string): unknown[] =>
  Array.isArray(value) ? value : fail(what);
export const orNull = <T>(value: unknown, read: (v: unknown) => T): T | null =>
  value === null ? null : read(value);
export const hex = (value: unknown): Hex =>
  isHex256(value) ? value : fail("key");

/** A listing from the worker or from the Keep's `GET /quests`. */
export function parseListing(value: unknown): Listing {
  if (!isRecord(value) || !isHex128(value.entity)) fail("listing");
  const kind = LISTING_KINDS.find((known) => known === value.kind);
  if (kind === undefined) fail("listing kind");
  return {
    entity: value.entity,
    kind,
    scope: str(value.scope, "listing scope"),
    title: str(value.title, "listing title"),
    description: str(value.description, "listing description"),
    crafts: list(value.crafts, "crafts").map((c) => str(c, "craft")),
    cell: str(value.cell, "listing cell"),
    starts: orNull(value.starts, (v) => num(v, "start")),
    hasPlaces: flag(value.hasPlaces, "listing places"),
  };
}

function parsePlace(value: unknown): QuestItem["place"] {
  if (value === null) return null;
  if (!isRecord(value)) fail("place");
  return {
    address: str(value.address, "address"),
    point: str(value.point, "point"),
  };
}

function parseSeat(value: unknown): Seat {
  if (value === null || value === "place" || value === "waiting") return value;
  return fail("seat");
}

function parseItem(value: unknown): QuestItem {
  if (!isRecord(value)) fail("Quest");
  const answer = value.answer;
  if (answer !== null && !isMusterAnswer(answer)) fail("answer");
  return {
    ...parseListing(value),
    event: isHex256(value.event) ? value.event : fail("Quest event"),
    ends: orNull(value.ends, (v) => num(v, "end")),
    zone: orNull(value.zone, (v) => str(v, "zone")),
    quest: orNull(value.quest, (v) => (isHex128(v) ? v : fail("Quest id"))),
    capacity: num(value.capacity, "capacity"),
    published: flag(value.published, "published"),
    listed: flag(value.listed, "listed"),
    asked: flag(value.asked, "asked"),
    outcome: orNull(value.outcome, (v) => str(v, "outcome")),
    cancelled: flag(value.cancelled, "cancelled"),
    isOrganizer: flag(value.isOrganizer, "organizer"),
    places: num(value.places, "places"),
    waiting: num(value.waiting, "waiting"),
    seat: parseSeat(value.seat),
    answer,
    place: parsePlace(value.place),
    lamport: num(value.lamport, "clock"),
  };
}

function parseRights(value: unknown): QuestRights {
  if (!isRecord(value)) fail("Quest rights");
  return {
    scope: str(value.scope, "rights scope"),
    name: str(value.name, "rights name"),
    persona: hex(value.persona),
    cell: orNull(value.cell, (v) => str(v, "cell")),
    mayPropose: flag(value.mayPropose, "rights"),
    proposeGrant: orNull(value.proposeGrant, hex),
    mayJoin: flag(value.mayJoin, "rights"),
    joinGrant: orNull(value.joinGrant, hex),
    stewardGrant: orNull(value.stewardGrant, hex),
  };
}

export function parseQuests(value: unknown): QuestsView {
  if (!isRecord(value)) fail("Quests");
  return {
    items: list(value.items, "Quests").map(parseItem),
    scopes: list(value.scopes, "Quest rights").map(parseRights),
  };
}

export function parseListings(value: unknown): Listing[] {
  return list(value, "listings").map(parseListing);
}
