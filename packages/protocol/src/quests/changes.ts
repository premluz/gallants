// Edits, updates, endings and a Muster's exact place (ADR-026, decisions 5, 7 and 8).
import type { JsonObject } from "../canonical.ts";
import { readText } from "../schemas.ts";
import { hasEnded, isOrganizer, mayManage } from "./entities.ts";
import {
  type CommonFields,
  optionalNumber,
  optionalText,
  readStrings,
  type Step,
} from "./state.ts";

/** Each field an edit holds replaces the one before; the last in protocol order wins. */
function edited<T extends CommonFields>(fields: T, payload: JsonObject): T {
  return {
    ...fields,
    title: optionalText(payload, "title") ?? fields.title,
    description: optionalText(payload, "description") ?? fields.description,
    crafts:
      payload.crafts === undefined
        ? fields.crafts
        : readStrings(payload, "crafts"),
    cell: optionalText(payload, "cell") ?? fields.cell,
    ends: optionalNumber(payload, "ends") ?? fields.ends,
    capacity: optionalNumber(payload, "capacity") ?? fields.capacity,
  };
}

export const editQuest: Step = (event, state, { standing }) => {
  const { payload } = event;
  if (payload === null) return null;
  const quest = state.quests[event.header.entity];
  if (quest === undefined) return "no_quest";
  if (!mayManage(state, quest, event, standing)) return "unauthorized";
  if (hasEnded(quest)) return "ended";
  const starts = optionalNumber(payload, "starts") ?? quest.fields.starts;
  quest.fields = { ...edited(quest.fields, payload), starts };
  return null;
};

export const editMuster: Step = (event, state, { standing }) => {
  const { payload } = event;
  if (payload === null) return null;
  const muster = state.musters[event.header.entity];
  if (muster === undefined) return "no_quest";
  if (!mayManage(state, muster, event, standing)) return "unauthorized";
  if (hasEnded(muster)) return "ended";
  muster.fields = {
    ...edited(muster.fields, payload),
    starts: optionalNumber(payload, "starts") ?? muster.fields.starts,
    zone: optionalText(payload, "zone") ?? muster.fields.zone,
  };
  return null;
};

/** Add-only: an update is never edited, only redacted by its author. */
export const postUpdate: Step = (event, state) => {
  const { payload, header } = event;
  if (payload === null) return null;
  const quest = state.quests[header.entity];
  if (quest === undefined) return "no_quest";
  if (!isOrganizer(state, quest, header.author)) return "unauthorized";
  quest.updates.push({
    id: event.id,
    author: header.author,
    created_at: header.created_at,
    body: readText(payload, "body"),
  });
  return null;
};

export const closeQuest: Step = (event, state, { standing }) => {
  if (event.payload === null) return null;
  const quest = state.quests[event.header.entity];
  if (quest === undefined) return "no_quest";
  if (!mayManage(state, quest, event, standing)) return "unauthorized";
  if (hasEnded(quest)) return "ended";
  quest.closed = readText(event.payload, "outcome");
  return null;
};

export const cancelMuster: Step = (event, state, { standing }) => {
  if (event.payload === null) return null;
  const muster = state.musters[event.header.entity];
  if (muster === undefined) return "no_quest";
  if (!mayManage(state, muster, event, standing)) return "unauthorized";
  if (hasEnded(muster)) return "ended";
  muster.cancelled = true;
  return null;
};

/** The last place in protocol order stands; a redacted one leaves the one before. */
export const placeMuster: Step = (event, state, { standing }) => {
  const { payload, header } = event;
  if (payload === null) return null;
  const muster = state.musters[header.entity];
  if (muster === undefined) return "no_quest";
  if (!mayManage(state, muster, event, standing)) return "unauthorized";
  if (hasEnded(muster)) return "ended";
  muster.place = {
    address: readText(payload, "address"),
    point: readText(payload, "point"),
    visibility: header.visibility,
    event: event.id,
  };
  return null;
};
