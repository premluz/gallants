// How dispatch reads on a device (ADR-023, decisions 10, 11 and 13): what a Summons
// is shown as, and the steps a Marshal's device takes without a tap. Pure.
import { type Hex, placesOf, type SummonsStatus } from "@gallants/protocol";
import type {
  CallView,
  CircleView,
  SummonsView,
} from "../store/circleMessages.ts";

/** How long a Gallant has to answer; a constant in r1 (decision 11). */
export const REPLY_WINDOW_MS = 30 * 60 * 1000;
/** An open Call nobody was confirmed for is highlighted after this long (REQ-091). */
export const UNASSIGNED_AFTER_MS = 60 * 60 * 1000;

const HELPED = "yes";

/** A reducer has no clock and no view of other Summonses, so these two are derived. */
export type Shown = SummonsStatus | "expired" | "superseded";

export const isFull = (call: CallView) => call.taken >= placesOf(call.fields);

export const isUnassigned = (call: CallView, now: number) =>
  call.isOpen && call.taken === 0 && now - call.opened > UNASSIGNED_AFTER_MS;

/** `call` is undefined on a Gallant's device, which is served no Call. */
export function shownAs(
  summons: SummonsView,
  call: CallView | undefined,
  now: number,
): Shown {
  const { status, turn, brief } = summons;
  if (status === "sent") return summons.replyBy < now ? "expired" : "sent";
  const neverConfirmed = turn !== null && brief === null;
  // Released after accepting: the place went to another Gallant (REQ-090).
  if (status === "withdrawn" && neverConfirmed) return "superseded";
  if (status === "accepted" && call !== undefined && isFull(call)) {
    return "superseded";
  }
  return status;
}

export type Settlement = {
  kind: "confirm" | "release" | "deed";
  summons: SummonsView;
};

const byTurn = (a: SummonsView, b: SummonsView) =>
  (a.turn ?? 0) - (b.turn ?? 0);

/**
 * What the device of the Marshal who sent a Summons writes by itself: a confirmation
 * for each acceptance while a place is free, in protocol order; a release for an
 * acceptance the Call has no place for; the Deed once the reporter said help came.
 */
export function settlementsOf(view: CircleView, me: Hex): Settlement[] {
  const calls = new Map(view.calls.map((call) => [call.entity, call]));
  const free = new Map(
    view.calls.map((call) => [
      call.entity,
      call.isOpen ? placesOf(call.fields) - call.taken : 0,
    ]),
  );
  const mine = view.summonses.filter((summons) => summons.creator === me);
  const steps: Settlement[] = [];
  for (const summons of mine
    .filter((s) => s.status === "accepted")
    .sort(byTurn)) {
    const left = free.get(summons.call);
    // Without the Call this device has no address to hand over.
    if (left === undefined) continue;
    free.set(summons.call, left - 1);
    steps.push({ kind: left > 0 ? "confirm" : "release", summons });
  }
  for (const summons of mine) {
    const helped = calls.get(summons.call)?.helped === HELPED;
    if (summons.status === "done" && summons.deed === null && helped) {
      steps.push({ kind: "deed", summons });
    }
  }
  return steps;
}

/** A Summons in one of these states holds a place of its Call, or may yet take one. */
const HOLDING: ReadonlySet<Shown> = new Set([
  "sent",
  "accepted",
  "confirmed",
  "done",
]);

/**
 * The places of a Call nobody is summoned for: a Summons declined, withdrawn or left
 * unanswered past its reply time frees its place again (REQ-088, REQ-090).
 */
export function unfilledPlaces(
  view: Pick<CircleView, "summonses">,
  call: CallView,
  now: number,
): number {
  const holding = view.summonses.filter(
    (summons) =>
      summons.call === call.entity && HOLDING.has(shownAs(summons, call, now)),
  );
  return Math.max(0, placesOf(call.fields) - holding.length);
}
