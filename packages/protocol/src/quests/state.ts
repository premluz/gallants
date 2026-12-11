// What Quests and Musters reduce to (ADR-026). A redacted proposal leaves nothing:
// a Quest is not a conversation that later events would need a tombstone for.
import type { JsonObject } from "../canonical.ts";
import type { Hex } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import type { MusterAnswer } from "./forms.ts";
import type { QuestStanding } from "./standing.ts";

/** The fields a Quest and a Muster share, as the last edit of each left them. */
export type CommonFields = {
  title: string;
  description: string;
  crafts: string[];
  cell: string;
  ends: number | null;
  capacity: number;
};
export type QuestFields = CommonFields & { starts: number | null };
export type MusterFields = CommonFields & { starts: number; zone: string };

type Entry = {
  author: Hex;
  created_at: number;
  lamport: number;
  /** The proposal: what its author redacts to delete it. */
  event: string;
  /** The audience every event of the entity carries (decision 3). */
  visibility: string;
  /** The organizer asked for Order-wide listing in the proposal (decision 2). */
  asked: boolean;
  published: boolean;
  /** Published Order-wide by a Steward, as the organizer asked (decision 4). */
  listed: boolean;
  /** The proposer first, then those named, in protocol order (decision 5). */
  organizers: Hex[];
  /** Members holding a place, in the order they took it (decision 6). */
  places: Hex[];
  /** Members waiting for a place, first in line first. */
  waiting: Hex[];
};

export type UpdateState = {
  id: string;
  author: Hex;
  created_at: number;
  body: string;
};

export type QuestState = Entry & {
  fields: QuestFields;
  /** The outcome once closed. */
  closed: string | null;
  updates: UpdateState[];
};

export type PlaceState = {
  address: string;
  point: string;
  /** `circle`, or `attendees` when kept for those going (decision 7). */
  visibility: string;
  event: string;
};

export type MusterState = Entry & {
  fields: MusterFields;
  /** The Quest's entity, or null for a Muster that stands alone. */
  quest: string | null;
  cancelled: boolean;
  answers: { [persona: string]: MusterAnswer };
  place: PlaceState | null;
};

export type QuestsState = {
  quests: { [entity: string]: QuestState };
  musters: { [entity: string]: MusterState };
};

/** For each entity, those taking a place and their protocol position when they did. */
export type Taking = Map<string, Map<Hex, number>>;

export type QuestContext = {
  standing: QuestStanding;
  taking: Taking;
  /** The event's position in protocol order. */
  at: number;
};

/** Applies one event; returns why it changed nothing, or null. */
export type Step = (
  event: SignedEvent,
  state: QuestsState,
  context: QuestContext,
) => string | null;

export function emptyQuests(): QuestsState {
  return { quests: {}, musters: {} };
}

export function readStrings(payload: JsonObject, field: string): string[] {
  const value = payload[field];
  if (!Array.isArray(value)) {
    throw new TypeError(
      `payload field "${field}" is not a list; was it verified?`,
    );
  }
  return value.filter((item): item is string => typeof item === "string");
}

export function optionalNumber(
  payload: JsonObject,
  field: string,
): number | null {
  const value = payload[field];
  return typeof value === "number" ? value : null;
}

export function optionalText(
  payload: JsonObject,
  field: string,
): string | null {
  const value = payload[field];
  return typeof value === "string" ? value : null;
}
