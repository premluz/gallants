// The Quest and Muster reducer (ADR-026): one pass in protocol order, each event judged
// by the Charter, memberships and grants as they stood at that point.
import { foundingKeyOf } from "../circles/scope.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import type { Authority } from "../reducers/authority.ts";
import { answer, join, settle } from "./answers.ts";
import {
  cancelMuster,
  closeQuest,
  editMuster,
  editQuest,
  placeMuster,
  postUpdate,
} from "./changes.ts";
import { entryOf } from "./entities.ts";
import {
  nameOrganizer,
  proposeMuster,
  proposeQuest,
  publishMuster,
  publishQuest,
} from "./proposals.ts";
import { questStanding } from "./standing.ts";
import {
  emptyQuests,
  type QuestsState,
  type Step,
  type Taking,
} from "./state.ts";

type Skip = (event: SignedEvent, reason: string) => void;

const STEPS: Readonly<Record<string, Step>> = {
  [EVENT.questProposed]: proposeQuest,
  [EVENT.questPublished]: publishQuest,
  [EVENT.questOrganizer]: nameOrganizer,
  [EVENT.questEdited]: editQuest,
  [EVENT.questJoined]: join,
  [EVENT.questUpdate]: postUpdate,
  [EVENT.questClosed]: closeQuest,
  [EVENT.musterProposed]: proposeMuster,
  [EVENT.musterPublished]: publishMuster,
  [EVENT.musterEdited]: editMuster,
  [EVENT.musterAnswered]: answer,
  [EVENT.musterPlaced]: placeMuster,
  [EVENT.musterCancelled]: cancelMuster,
};

const CIRCLE = "circle";
const ORDER_WIDE = "circle+members";
const ATTENDEES = "attendees";
const PLACE_AUDIENCES: readonly string[] = [CIRCLE, ATTENDEES];
const PROPOSALS: readonly string[] = [
  EVENT.questProposed,
  EVENT.musterProposed,
];

/** The audience an event must carry, or null where it may carry none (decision 3). */
function expectedVisibility(event: SignedEvent, state: QuestsState) {
  const { type, entity } = event.header;
  if (PROPOSALS.includes(type)) {
    return event.payload?.order === true ? [ORDER_WIDE] : [CIRCLE];
  }
  if (type === EVENT.musterPlaced) return PLACE_AUDIENCES;
  const item = entryOf(state, entity);
  return item === undefined ? null : [item.visibility];
}

function misplaced(event: SignedEvent, state: QuestsState): string | null {
  if (foundingKeyOf(event.header.scope) === null) return "wrong_scope";
  if (event.payload === null) return null;
  const expected = expectedVisibility(event, state);
  if (expected === null) return null;
  return expected.includes(event.header.visibility) ? null : "wrong_visibility";
}

/** `ordered` is in protocol order with redactions honored. */
export function reduceQuests(
  ordered: readonly SignedEvent[],
  authority: Authority,
  skip: Skip,
): QuestsState {
  const standing = questStanding(authority);
  const state = emptyQuests();
  const taking: Taking = new Map();
  ordered.forEach((event, at) => {
    standing.pass(event);
    const step = STEPS[event.header.type];
    if (step === undefined) return;
    const context = { standing, taking, at };
    const reason = misplaced(event, state) ?? step(event, state, context);
    if (reason !== null) skip(event, reason);
  });
  settle(state, taking);
  return state;
}
