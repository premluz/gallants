// What Quest and Muster events carry (ADR-026, decisions 2 and 5 to 8). The `order`
// a proposal asks for is fixed with its header's audience, so no edit may change it.
import { EVENT } from "../events.ts";
import { isPlaceCell } from "../geo/geohash.ts";
import { isSkillKey } from "../reducers/skillKey.ts";

/** Crafts one Quest or Muster may ask for (decision 2). */
export const MAX_CRAFTS = 5;
/** A Muster's capacity, or a Quest's: 0 means places are not counted. */
export const NO_CAPACITY = 0;

export const MUSTER_ANSWERS = ["going", "maybe", "not_going"] as const;
export type MusterAnswer = (typeof MUSTER_ANSWERS)[number];

/** The Charter field a Steward sets to `yes` to publish proposals on arrival. */
export const QUESTS_DIRECT = "quests_direct";

/** An IANA zone name, by its shape: the list itself differs between runtimes. */
const ZONE = /^(UTC|[A-Za-z_]+(\/[A-Za-z0-9_+-]+)+)$/;
const MAX_ZONE_LENGTH = 64;

export function isCrafts(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length <= MAX_CRAFTS &&
    new Set(value).size === value.length &&
    value.every(isSkillKey)
  );
}

export function isCapacity(value: unknown): boolean {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export function isZone(value: unknown): boolean {
  return (
    typeof value === "string" &&
    value.length <= MAX_ZONE_LENGTH &&
    ZONE.test(value)
  );
}

export function isMusterAnswer(value: unknown): value is MusterAnswer {
  return MUSTER_ANSWERS.some((answer) => answer === value);
}

/** Payload kinds the Quest schemas add, by name. */
export const QUEST_CHECKS = {
  crafts: isCrafts,
  capacity: isCapacity,
  zone: isZone,
  muster_answer: isMusterAnswer,
  place_cell: isPlaceCell,
} as const satisfies Readonly<Record<string, (value: unknown) => boolean>>;
export type QuestKind = keyof typeof QUEST_CHECKS;

type Field =
  | QuestKind
  | "text"
  | "key"
  | "entity_id"
  | "time"
  | "flag"
  | "coarse_cell";
type Schemas = Readonly<Record<string, Readonly<Record<string, Field>>>>;

const PROPOSAL = {
  title: "text",
  description: "text",
  crafts: "crafts",
  cell: "coarse_cell",
  capacity: "capacity",
  order: "flag",
} as const;

/** An edit holds only the fields it changes (decision 5). */
const EDITABLE = {
  title: "text",
  description: "text",
  crafts: "crafts",
  cell: "coarse_cell",
  starts: "time",
  ends: "time",
  capacity: "capacity",
} as const;

export const QUEST_SCHEMAS: Schemas = {
  [EVENT.questProposed]: PROPOSAL,
  [EVENT.questPublished]: { order: "flag" },
  [EVENT.questOrganizer]: { persona: "key", added: "flag" },
  [EVENT.questEdited]: {},
  [EVENT.questJoined]: { joined: "flag" },
  [EVENT.questUpdate]: { body: "text" },
  [EVENT.questClosed]: { outcome: "text" },
  [EVENT.musterProposed]: { ...PROPOSAL, starts: "time", zone: "zone" },
  [EVENT.musterPublished]: { order: "flag" },
  [EVENT.musterEdited]: {},
  [EVENT.musterAnswered]: { answer: "muster_answer" },
  [EVENT.musterPlaced]: { address: "text", point: "place_cell" },
  [EVENT.musterCancelled]: {},
};

export const QUEST_OPTIONAL: Schemas = {
  [EVENT.questProposed]: { starts: "time", ends: "time" },
  [EVENT.questEdited]: EDITABLE,
  // A Muster stands alone unless it names its Quest's entity (decision 1).
  [EVENT.musterProposed]: { ends: "time", quest: "entity_id" },
  [EVENT.musterEdited]: { ...EDITABLE, zone: "zone" },
};
