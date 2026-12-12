// The shapes matching reads and returns (ADR-023, decisions 5 to 7).
import type { Band } from "../geo/distance.ts";
import type { WeekDay } from "../profile/availability.ts";
import type { SummonsState } from "../reducers/summonsState.ts";
import type { ScorePart } from "./matchScore.ts";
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
  | "already_summoned"
  | "sanctioned";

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
  /** Members a sanction holds at `time.at`, from `sanctionedAt` (ADR-028, decision 5). */
  sanctioned?: ReadonlySet<string>;
};

export type Candidate = {
  entry: RosterEntry;
  band: Band;
  score: number;
  parts: ScorePart[];
};
export type Excluded = { entry: RosterEntry; reasons: ExcludeReason[] };
export type MatchResult = { candidates: Candidate[]; excluded: Excluded[] };
