// Proposing, publishing and naming organizers (ADR-026, decisions 2, 4 and 5).
import type { JsonObject } from "../canonical.ts";
import { readCount } from "../chronicle/state.ts";
import type { SignedEvent } from "../envelope.ts";
import { readText } from "../schemas.ts";
import { hasEnded, isTaken } from "./entities.ts";
import {
  type CommonFields,
  type MusterState,
  optionalNumber,
  optionalText,
  type QuestState,
  type QuestsState,
  readStrings,
  type Step,
} from "./state.ts";

function commonOf(payload: JsonObject): CommonFields {
  return {
    title: readText(payload, "title"),
    description: readText(payload, "description"),
    crafts: readStrings(payload, "crafts"),
    cell: readText(payload, "cell"),
    ends: optionalNumber(payload, "ends"),
    capacity: readCount(payload, "capacity"),
  };
}

function entryFrom(
  event: SignedEvent,
  payload: JsonObject,
  published: boolean,
) {
  const { author, created_at, lamport, visibility } = event.header;
  return {
    author,
    created_at,
    lamport,
    event: event.id,
    visibility,
    asked: payload.order === true,
    published,
    listed: false,
    organizers: [author],
    places: [],
    waiting: [],
  };
}

/** A redacted proposal leaves nothing, and its entity's other events find nothing. */
export const proposeQuest: Step = (event, state, { standing }) => {
  const { payload, header } = event;
  if (payload === null) return null;
  if (isTaken(state, header.entity)) return "quest_exists";
  if (!standing.mayPropose(event)) return "unauthorized";
  state.quests[header.entity] = {
    ...entryFrom(event, payload, standing.direct()),
    fields: { ...commonOf(payload), starts: optionalNumber(payload, "starts") },
    closed: null,
    updates: [],
  };
  return null;
};

/** One of its organizers proposing under a published Quest publishes with it. */
export const proposeMuster: Step = (event, state, { standing }) => {
  const { payload, header } = event;
  if (payload === null) return null;
  if (isTaken(state, header.entity)) return "quest_exists";
  if (!standing.mayPropose(event)) return "unauthorized";
  const quest = optionalText(payload, "quest");
  const parent = quest === null ? undefined : state.quests[quest];
  if (quest !== null && parent === undefined) return "no_quest";
  if (parent !== undefined && hasEnded(parent)) return "ended";
  const withQuest =
    parent?.published === true && parent.organizers.includes(header.author);
  const entry = entryFrom(event, payload, standing.direct() || withQuest);
  state.musters[header.entity] = {
    ...entry,
    listed: withQuest && parent.listed && entry.asked,
    fields: {
      ...commonOf(payload),
      starts: readCount(payload, "starts"),
      zone: readText(payload, "zone"),
    },
    quest,
    cancelled: false,
    answers: {},
    place: null,
  };
  return null;
};

type Pick = (
  state: QuestsState,
  entity: string,
) => QuestState | MusterState | undefined;

/** Once only: a proposal published on arrival is never listed Order-wide. */
const publishing =
  (pick: Pick): Step =>
  (event, state, { standing }) => {
    if (event.payload === null) return null;
    const item = pick(state, event.header.entity);
    if (item === undefined) return "no_quest";
    if (!standing.isSteward(event)) return "unauthorized";
    if (hasEnded(item)) return "ended";
    if (item.published) return "already_published";
    item.published = true;
    item.listed = item.asked && event.payload.order === true;
    return null;
  };

export const publishQuest = publishing((state, entity) => state.quests[entity]);
export const publishMuster = publishing(
  (state, entity) => state.musters[entity],
);

/** The proposer names organizers; the proposer stays one (decision 5). */
export const nameOrganizer: Step = (event, state) => {
  if (event.payload === null) return null;
  const quest = state.quests[event.header.entity];
  if (quest === undefined) return "no_quest";
  if (quest.author !== event.header.author) return "unauthorized";
  if (quest.closed !== null) return "ended";
  const persona = readText(event.payload, "persona");
  if (persona === quest.author) return "proposer";
  const others = quest.organizers.filter((key) => key !== persona);
  quest.organizers =
    event.payload.added === true ? [...others, persona] : others;
  return null;
};
