// Builds the Quests and Musters a device shows from its Circles' reduced state
// (ADR-026). Unpublished proposals are shown only to their organizers and Stewards
// (decision 3), and a kept place only to those `attendeesOf` names (decision 7): a
// device cannot unlearn a place, but it stops showing it.
import {
  attendeesOf,
  type Hex,
  listingOf,
  type MusterState,
  organizersOf,
  type QuestState,
  type QuestsState,
} from "@gallants/protocol";
import type { Joined } from "./chronicleRights.ts";
import type { CircleSource } from "./circleView.ts";
import type {
  QuestItem,
  QuestRights,
  QuestsView,
  Seat,
} from "./questMessages.ts";
import { questRights } from "./questRights.ts";

type Item = QuestState | MusterState;

function seatOf(item: Item, persona: Hex): Seat {
  if (item.places.includes(persona)) return "place";
  return item.waiting.includes(persona) ? "waiting" : null;
}

const organizers = (state: QuestsState, item: Item): Hex[] =>
  "closed" in item ? item.organizers : organizersOf(state, item);

function placeShown(state: QuestsState, entity: string, rights: QuestRights) {
  const place = state.musters[entity]?.place ?? null;
  if (place === null) return null;
  const mayRead =
    place.visibility === "circle" ||
    rights.stewardGrant !== null ||
    attendeesOf(state, entity).has(rights.persona);
  return mayRead ? { address: place.address, point: place.point } : null;
}

function itemOf(
  state: QuestsState,
  entity: string,
  item: Item,
  rights: QuestRights,
): QuestItem {
  const isMuster = !("closed" in item);
  const kind = isMuster ? "muster" : "quest";
  const { persona } = rights;
  return {
    ...listingOf(rights.scope, entity, kind, item),
    event: item.event,
    ends: item.fields.ends,
    zone: isMuster ? item.fields.zone : null,
    quest: isMuster ? item.quest : null,
    capacity: item.fields.capacity,
    published: item.published,
    listed: item.listed,
    asked: item.asked,
    outcome: isMuster ? null : item.closed,
    cancelled: isMuster ? item.cancelled : false,
    isOrganizer: organizers(state, item).includes(persona),
    places: item.places.length,
    waiting: item.waiting.length,
    seat: seatOf(item, persona),
    answer: isMuster ? (item.answers[persona] ?? null) : null,
    place: isMuster ? placeShown(state, entity, rights) : null,
    lamport: item.lamport,
  };
}

function itemsIn(source: CircleSource, rights: QuestRights): QuestItem[] {
  const state = source.state(rights.scope).quests;
  const all: [string, Item][] = [
    ...Object.entries(state.quests),
    ...Object.entries(state.musters),
  ];
  return all
    .map(([entity, item]) => itemOf(state, entity, item, rights))
    .filter(
      (item) =>
        item.published || item.isOrganizer || rights.stewardGrant !== null,
    );
}

/** `joined` lists each Circle once, with the persona that is a member there. */
export function questsView(
  source: CircleSource,
  joined: readonly Joined[],
): QuestsView {
  const scopes = joined.map((circle) => questRights(source, circle));
  return {
    items: scopes.flatMap((rights) => itemsIn(source, rights)),
    scopes,
  };
}
