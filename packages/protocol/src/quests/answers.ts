// One answer per member, and who holds the places (ADR-026, decisions 6 and 7). Places
// go by the protocol position of the event that made a member joined or going, so two
// members taking the last place offline resolve the same way on every device.
import type { Hex } from "../crypto.ts";
import { readText } from "../schemas.ts";
import { hasEnded, organizersOf } from "./entities.ts";
import { isMusterAnswer, NO_CAPACITY } from "./forms.ts";
import type {
  MusterState,
  QuestContext,
  QuestState,
  QuestsState,
  Step,
  Taking,
} from "./state.ts";

/** A member still taking keeps the position of the event that first made it so. */
function take(context: QuestContext, entity: string, member: Hex, on: boolean) {
  const seats = context.taking.get(entity) ?? new Map<Hex, number>();
  context.taking.set(entity, seats);
  if (!on) seats.delete(member);
  else if (!seats.has(member)) seats.set(member, context.at);
}

function refusal(item: QuestState | MusterState | undefined): string | null {
  if (item === undefined) return "no_quest";
  if (!item.published) return "not_published";
  return hasEnded(item) ? "ended" : null;
}

export const join: Step = (event, state, context) => {
  const { payload, header } = event;
  if (payload === null) return null;
  const refused = refusal(state.quests[header.entity]);
  if (refused !== null) return refused;
  if (!context.standing.mayJoin(event)) return "unauthorized";
  take(context, header.entity, header.author, payload.joined === true);
  return null;
};

export const answer: Step = (event, state, context) => {
  const { payload, header } = event;
  if (payload === null) return null;
  const muster = state.musters[header.entity];
  const refused = refusal(muster);
  if (refused !== null || muster === undefined) return refused;
  if (!context.standing.mayJoin(event)) return "unauthorized";
  const given = readText(payload, "answer");
  if (!isMusterAnswer(given)) return "malformed";
  muster.answers[header.author] = given;
  take(context, header.entity, header.author, given === "going");
  return null;
};

function seat(item: QuestState | MusterState, seats: Map<Hex, number>) {
  const inLine = [...seats]
    .sort(([, a], [, b]) => a - b)
    .map(([member]) => member);
  const { capacity } = item.fields;
  const limit = capacity === NO_CAPACITY ? inLine.length : capacity;
  item.places = inLine.slice(0, limit);
  item.waiting = inLine.slice(limit);
}

/** Run once every event is applied, so a later capacity edit counts. */
export function settle(state: QuestsState, taking: Taking): void {
  for (const [entity, seats] of taking) {
    const item = state.quests[entity] ?? state.musters[entity];
    if (item !== undefined) seat(item, seats);
  }
}

/** Who reads an `attendees` event besides the Circle's Stewards (decision 7). */
export function attendeesOf(state: QuestsState, muster: string): Set<Hex> {
  const item = state.musters[muster];
  if (item === undefined) return new Set();
  return new Set([...organizersOf(state, item), ...item.places]);
}
