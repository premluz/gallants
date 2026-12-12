// The notifications a clock raises (ADR-029, decision 2): a Summons about to expire, a
// Call nobody has taken, and a Muster about to start. Reducers have no clock (ADR-011),
// so these are read from the state at `now`, on the device and on the Keep alike.
import type { Hex } from "../crypto.ts";
import type { ScopeState } from "../reduce.ts";
import type { Addressee } from "./audience.ts";
import type { Notification } from "./derive.ts";
import {
  CALL_WAIT_MS,
  MUSTER_LEADS_MS,
  type NotificationType,
  SUMMONS_WARNING_MS,
  URGENCY,
} from "./table.ts";

type Clocked = { scope: string; state: ScopeState; to: Addressee; now: number };

/** Summons states in which a Call counts as taken. */
const TAKEN = new Set(["accepted", "confirmed", "done"]);

function due(
  input: Clocked,
  type: NotificationType,
  item: { entity: string; at: number; part?: string },
): Notification {
  const suffix = item.part === undefined ? "" : `:${item.part}`;
  return {
    key: `${type}:${item.entity}${suffix}`,
    type,
    urgency: URGENCY[type],
    scope: input.scope,
    entity: item.entity,
    event: null,
    at: item.at,
  };
}

function expiring(input: Clocked): Notification[] {
  const { state, to, now } = input;
  return Object.entries(state.summonses).flatMap(([entity, summons]) => {
    const at = summons.replyBy - SUMMONS_WARNING_MS;
    const isDue = now >= at && now < summons.replyBy;
    const isMine = summons.subject === to.persona && summons.status === "sent";
    return isDue && isMine
      ? [due(input, "summons_expiring", { entity, at })]
      : [];
  });
}

function waiting(input: Clocked): Notification[] {
  const { state, to, now } = input;
  if (!to.holds("marshal")) return [];
  const taken = new Set(
    Object.values(state.summonses)
      .filter((summons) => TAKEN.has(summons.status))
      .map((summons) => summons.call),
  );
  return Object.entries(state.calls).flatMap(([entity, call]) => {
    const at = call.opened + CALL_WAIT_MS;
    const isWaiting = call.status === "open" && !taken.has(entity);
    return isWaiting && now >= at
      ? [due(input, "call_waiting", { entity, at })]
      : [];
  });
}

function attends(
  answers: { [persona: string]: string },
  places: Hex[],
  who: Hex,
) {
  return places.includes(who) || answers[who] === "going";
}

function reminders(input: Clocked): Notification[] {
  const { state, to, now } = input;
  return Object.entries(state.quests.musters).flatMap(([entity, muster]) => {
    if (muster.cancelled) return [];
    if (!attends(muster.answers, muster.places, to.persona)) return [];
    const starts = muster.fields.starts;
    return MUSTER_LEADS_MS.flatMap((lead) => {
      const at = starts - lead;
      if (now < at || now >= starts) return [];
      return [
        due(input, "muster_reminder", { entity, at, part: String(lead) }),
      ];
    });
  });
}

export function clockedFor(input: Clocked): Notification[] {
  return [...expiring(input), ...waiting(input), ...reminders(input)];
}
