// Matching Gallants to a Call (ADR-023, decisions 5 to 7; ADR-014): one pure function,
// so every device and any later automation rank alike. It reads cells, never a
// member's position: there is none (REQ-087).
import { BAND, type Band, bandBetween, distanceKm } from "../geo/distance.ts";
import { cellCenter } from "../geo/geohash.ts";
import {
  summarizeAvailability,
  type WeekDay,
} from "../profile/availability.ts";
import {
  AREA_FIELD,
  type CraftLevel,
  craftsOf,
  LANGUAGES_FIELD,
  listOf,
  radiusOf,
} from "../profile/fields.ts";
import type { SummonsState } from "../reducers/summonsState.ts";
import {
  type Facts,
  historiesOf,
  type ScorePart,
  scoreParts,
} from "./matchScore.ts";
import type { RosterEntry } from "./roster.ts";

export type ExcludeReason =
  | "missing_craft"
  | "unconfirmed_craft"
  | "not_a_gallant"
  | "masked"
  | "away"
  | "unavailable"
  | "no_area"
  | "out_of_reach"
  | "already_summoned";

/** Filters a Marshal may switch off to see who else there is (REQ-086). */
export type Relaxable = "out_of_reach" | "unavailable";

export type MatchTime = {
  /** The Marshal's clock, in milliseconds. */
  at: number;
  /** The date and weekday on the Marshal's calendar, which the Chapter shares. */
  date: string;
  day: WeekDay;
};

export type MatchInput = {
  /** The Call's entity and its fields. */
  call: { entity: string; fields: { readonly [field: string]: string } };
  roster: readonly RosterEntry[];
  /** Every Summons of the scope, for history and for who is already asked. */
  summonses: readonly SummonsState[];
  /** Craft ids the Order's list marks as regulated (REQ-067). */
  regulated: ReadonlySet<string>;
  time: MatchTime;
  relax?: readonly Relaxable[];
};

export type Candidate = {
  entry: RosterEntry;
  band: Band;
  score: number;
  parts: ScorePart[];
};
export type Excluded = { entry: RosterEntry; reasons: ExcludeReason[] };
export type MatchResult = { candidates: Candidate[]; excluded: Excluded[] };

const STILL_STANDS: readonly string[] = [
  "sent",
  "accepted",
  "confirmed",
  "done",
];

type Need = {
  crafts: string[];
  isSensitive: boolean;
  isNow: boolean;
  cell: string;
  language: string | undefined;
  regulated: ReadonlySet<string>;
  asked: ReadonlySet<string>;
  time: MatchTime;
};

function needOf(input: MatchInput): Need {
  const { fields, entity } = input.call;
  const asked = input.summonses
    .filter((s) => s.call === entity && STILL_STANDS.includes(s.status))
    .flatMap((s) => (s.subject === null ? [] : [s.subject]));
  return {
    crafts: listOf(fields.crafts),
    isSensitive: fields.sensitive === "yes",
    isNow: fields.when === "now",
    cell: fields.cell ?? "",
    language: fields.language,
    regulated: input.regulated,
    asked: new Set(asked),
    time: input.time,
  };
}

function craftReasons(need: Need, entry: RosterEntry): ExcludeReason[] {
  const held = craftsOf(entry.fields);
  const reasons: ExcludeReason[] = [];
  if (need.crafts.some((craft) => !held.has(craft))) {
    reasons.push("missing_craft");
  }
  const isUnconfirmed = (craft: string) =>
    need.regulated.has(craft) && !entry.confirmed.includes(craft);
  if (need.isSensitive && need.crafts.some(isUnconfirmed)) {
    reasons.push("unconfirmed_craft");
  }
  if (need.isSensitive && !entry.isGallant) reasons.push("not_a_gallant");
  if (need.isSensitive && entry.visor !== "named") reasons.push("masked");
  return reasons;
}

/**
 * Whether the Call's cell is in reach: inside the member's radius between cell centres,
 * or, with no radius given, in their own cell or a neighbouring one.
 */
function reach(need: Need, entry: RosterEntry): Band | ExcludeReason {
  const home = entry.fields[AREA_FIELD];
  if (home === undefined || need.cell === "") return "no_area";
  const band = bandBetween(need.cell, home);
  const radius = radiusOf(entry.fields);
  const isNear =
    radius === null
      ? band !== BAND.further
      : distanceKm(cellCenter(need.cell), cellCenter(home)) <= radius;
  return home === need.cell || isNear ? band : "out_of_reach";
}

/**
 * The parts of a day carry no hours and "available now" does not lapse (Q-019), so a
 * Call for now asks only whether the member is on, or free at some part of today.
 * A member who gave no availability at all is kept and marked unknown.
 */
function availabilityOf(
  need: Need,
  entry: RosterEntry,
): Facts["availability"] | ExcludeReason {
  const { nowSince, awayUntil, week } = summarizeAvailability(entry.fields);
  if (awayUntil !== null && awayUntil > need.time.date) return "away";
  if (nowSince !== null) return "now";
  if (week[need.time.day].length > 0) return "today";
  const gaveNone = Object.values(week).every((parts) => parts.length === 0);
  return gaveNone || !need.isNow ? "unknown" : "unavailable";
}

const isReason = (value: string | number): value is ExcludeReason =>
  typeof value === "string" && !["now", "today", "unknown"].includes(value);

function levelsOf(need: Need, entry: RosterEntry): CraftLevel[] {
  const held = craftsOf(entry.fields);
  return need.crafts.flatMap((craft) => {
    const level = held.get(craft);
    return level === undefined ? [] : [level];
  });
}

/** Every standing member, as a candidate with a score or excluded with the reasons. */
export function matchGallants(input: MatchInput): MatchResult {
  const need = needOf(input);
  const relaxed = new Set<ExcludeReason>(input.relax ?? []);
  const histories = historiesOf(input.summonses, input.time.at);
  const result: MatchResult = { candidates: [], excluded: [] };
  for (const entry of input.roster) {
    const band = reach(need, entry);
    const availability = availabilityOf(need, entry);
    const reasons = [
      ...craftReasons(need, entry),
      ...[band, availability].filter(isReason),
      ...(need.asked.has(entry.persona) ? ["already_summoned" as const] : []),
    ].filter((reason) => !relaxed.has(reason));
    if (reasons.length > 0) {
      result.excluded.push({ entry, reasons });
      continue;
    }
    const facts: Facts = {
      band: typeof band === "number" ? band : BAND.further,
      levels: levelsOf(need, entry),
      sharesLanguage:
        need.language !== undefined &&
        listOf(entry.fields[LANGUAGES_FIELD]).includes(need.language),
      availability: isReason(availability) ? "unknown" : availability,
      history: histories.get(entry.persona),
    };
    const parts = scoreParts(facts);
    const score = parts.reduce((sum, part) => sum + part.points, 0);
    result.candidates.push({ entry, band: facts.band, score, parts });
  }
  result.candidates.sort(
    (a, b) => b.score - a.score || (a.entry.persona < b.entry.persona ? -1 : 1),
  );
  return result;
}
