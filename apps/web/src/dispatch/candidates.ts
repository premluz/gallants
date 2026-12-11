// Candidates for a Call from what the device holds (ADR-023, decisions 5 and 17), so
// a Marshal matches with no connection. The ranking is the protocol's.
import {
  type Hex,
  type MatchResult,
  type MatchTime,
  matchGallants,
  type Relaxable,
  WEEK_DAYS,
} from "@gallants/protocol";
import type { CraftList } from "../account/craftList.ts";
import type { CallView, CircleView } from "../store/circleMessages.ts";

/** `Date#getDay` counts from Sunday; the week of a pattern starts on Monday. */
const SUNDAY_TO_MONDAY_FIRST = 6;
const DAYS = WEEK_DAYS.length;
const TWO_DIGITS = 2;

const padded = (value: number) => String(value).padStart(TWO_DIGITS, "0");

/** The Marshal's calendar day, which the Chapter shares. */
export function matchTimeOf(now: number): MatchTime {
  const at = new Date(now);
  const day = WEEK_DAYS[(at.getDay() + SUNDAY_TO_MONDAY_FIRST) % DAYS];
  if (day === undefined) throw new Error(`Dispatch: ${now} is not a time`);
  const date = [
    at.getFullYear(),
    padded(at.getMonth() + 1),
    padded(at.getDate()),
  ].join("-");
  return { at: now, date, day };
}

export function regulatedIn(crafts: CraftList): ReadonlySet<string> {
  return new Set(
    crafts.crafts.filter((craft) => craft.isRegulated).map((craft) => craft.id),
  );
}

/** Which assisting Fellowship each lent member is from; the Chapter's own are left out. */
export function fellowshipsOf(view: CircleView): ReadonlyMap<Hex, string> {
  const own = new Set(view.roster.map((entry) => entry.persona));
  const from = new Map<Hex, string>();
  for (const { scope, roster } of view.lent) {
    for (const { persona } of roster) {
      if (!own.has(persona) && !from.has(persona)) from.set(persona, scope);
    }
  }
  return from;
}

/** The view with the lent members on its roster, for a Marshal who includes them. */
export function withLent(view: CircleView): CircleView {
  const from = fellowshipsOf(view);
  const lent = view.lent.flatMap(({ scope, roster }) =>
    roster.filter((entry) => from.get(entry.persona) === scope),
  );
  return { ...view, roster: [...view.roster, ...lent] };
}

/** Every standing member of the roster, ranked or excluded with the reasons. */
export function candidatesOf(
  view: CircleView,
  call: CallView,
  regulated: ReadonlySet<string>,
  now: number,
  relax: readonly Relaxable[],
): MatchResult {
  return matchGallants({
    call: { entity: call.entity, fields: call.fields },
    roster: view.roster.map((entry) => ({ ...entry, since: null })),
    summonses: view.summonses.map((summons) => ({
      ...summons,
      removed: false,
    })),
    regulated,
    time: matchTimeOf(now),
    relax,
  });
}
