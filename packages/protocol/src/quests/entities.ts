// Looking up a Quest or Muster and who organizes it (ADR-026, decisions 5 and 7).
import type { Hex } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import type { QuestStanding } from "./standing.ts";
import type { MusterState, QuestState, QuestsState } from "./state.ts";

export function isTaken(state: QuestsState, entity: string): boolean {
  return (
    Object.hasOwn(state.quests, entity) || Object.hasOwn(state.musters, entity)
  );
}

export function entryOf(
  state: QuestsState,
  entity: string,
): QuestState | MusterState | undefined {
  return state.quests[entity] ?? state.musters[entity];
}

/** A Muster under a Quest is organized by the Quest's organizers too. */
export function organizersOf(state: QuestsState, muster: MusterState): Hex[] {
  const parent = muster.quest === null ? undefined : state.quests[muster.quest];
  const fromQuest = parent?.organizers ?? [];
  return [...new Set([...muster.organizers, ...fromQuest])];
}

export function isOrganizer(
  state: QuestsState,
  item: QuestState | MusterState,
  persona: Hex,
): boolean {
  if ("closed" in item) return item.organizers.includes(persona);
  return organizersOf(state, item).includes(persona);
}

/** Edits, closing and cancelling: an organizer or a Steward (decisions 5 and 8). */
export function mayManage(
  state: QuestsState,
  item: QuestState | MusterState,
  event: SignedEvent,
  standing: QuestStanding,
): boolean {
  return (
    isOrganizer(state, item, event.header.author) || standing.isSteward(event)
  );
}

export function hasEnded(item: QuestState | MusterState): boolean {
  return "closed" in item ? item.closed !== null : item.cancelled;
}
