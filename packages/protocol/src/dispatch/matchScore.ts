// How a candidate is ranked (ADR-023, decision 7): fixed points per signal, each kept
// so the console can show how a score is composed (REQ-086).
import { BAND, type Band } from "../geo/distance.ts";
import type { CraftLevel } from "../profile/fields.ts";
import type { SummonsState } from "../reducers/summonsState.ts";

export type Signal =
  | "distance"
  | "craft_level"
  | "language"
  | "available_now"
  | "available_today"
  | "recent_load"
  | "reliability";

export type ScorePart = { signal: Signal; points: number };

/** The shipped weights; a Circle cannot change them in r1. */
export const MATCH_WEIGHTS = {
  distance: { [BAND.sameCell]: 30, [BAND.neighbor]: 20, [BAND.further]: 10 },
  craftLevel: { learning: 4, capable: 8, expert: 12 },
  language: 10,
  availableNow: 10,
  availableToday: 5,
  /** Taken off for each Summons accepted inside the load window, down to the floor. */
  perRecentSummons: -5,
  loadFloor: -20,
  reliability: 10,
} as const;

export const LOAD_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

const TOOK_IT: readonly string[] = ["accepted", "confirmed", "done"];

export type History = {
  recent: number;
  sent: number;
  answered: number;
  done: number;
};

/** What each persona's past Summons in this Circle say, read once for all members. */
export function historiesOf(
  summonses: readonly SummonsState[],
  now: number,
): Map<string, History> {
  const histories = new Map<string, History>();
  for (const summons of summonses) {
    if (summons.subject === null || summons.status === "withdrawn") continue;
    const history = histories.get(summons.subject) ?? {
      recent: 0,
      sent: 0,
      answered: 0,
      done: 0,
    };
    histories.set(summons.subject, history);
    history.sent += 1;
    if (summons.status !== "sent") history.answered += 1;
    if (summons.status === "done") history.done += 1;
    const isRecent = summons.sent >= now - LOAD_WINDOW_MS;
    if (isRecent && TOOK_IT.includes(summons.status)) history.recent += 1;
  }
  return histories;
}

export type Facts = {
  band: Band;
  /** The member's level in each craft the Call names. */
  levels: readonly CraftLevel[];
  sharesLanguage: boolean;
  availability: "now" | "today" | "unknown";
  history: History | undefined;
};

function historyParts(history: History | undefined): ScorePart[] {
  if (history === undefined) return [];
  const weights = MATCH_WEIGHTS;
  const load = Math.max(
    weights.loadFloor,
    history.recent * weights.perRecentSummons,
  );
  // Half for answering at all, half for seeing a Summons through.
  const share = (history.answered + history.done) / (2 * history.sent);
  return [
    { signal: "recent_load", points: load },
    { signal: "reliability", points: Math.round(share * weights.reliability) },
  ];
}

/** The parts that apply to this candidate; a signal worth nothing is left out. */
export function scoreParts(facts: Facts): ScorePart[] {
  const weights = MATCH_WEIGHTS;
  const levels = facts.levels.map((level) => weights.craftLevel[level]);
  const craft =
    levels.length === 0
      ? 0
      : Math.round(levels.reduce((a, b) => a + b, 0) / levels.length);
  const parts: ScorePart[] = [
    { signal: "distance", points: weights.distance[facts.band] },
    { signal: "craft_level", points: craft },
    { signal: "language", points: facts.sharesLanguage ? weights.language : 0 },
    {
      signal: "available_now",
      points: facts.availability === "now" ? weights.availableNow : 0,
    },
    {
      signal: "available_today",
      points: facts.availability === "today" ? weights.availableToday : 0,
    },
    ...historyParts(facts.history),
  ];
  return parts.filter((part) => part.points !== 0);
}
