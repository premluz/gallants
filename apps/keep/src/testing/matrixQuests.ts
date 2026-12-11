// The Quest cells of TEST-020 (ADR-026, decisions 2 and 6): who may propose a Quest,
// and who may join one a Steward published. A Squire joins without a grant of its
// kind; the table's row says yes, and the reducer takes a member's join.
import { type Action, EVENT, type SignedEvent } from "@gallants/protocol";
import { entityId, makeEvent } from "@gallants/protocol/testing";
import { type Cell, HOLDERS, type Holder, label } from "./matrix.ts";

const PROPOSE_LAMPORT = 11;
const JOIN_LAMPORT = 13;
const MATRIX_QUEST = entityId("matrix-quest");

const fields = {
  title: "Invented work",
  description: "On an invented green",
  crafts: ["carpentry"],
  cell: "u33dc",
  capacity: 0,
  order: false,
};

function holder(role: string): Holder {
  const found = HOLDERS.find((h) => h.role === role);
  if (found === undefined) throw new Error(`the matrix has no ${role}`);
  return found;
}

function proposed(h: Holder, entity: string): SignedEvent {
  return makeEvent({
    type: EVENT.questProposed,
    by: h.keys,
    entity,
    lamport: PROPOSE_LAMPORT,
    auth: h.circleGrant,
    fields,
  });
}

/** A Gallant's Quest the Steward published, for the join cells to answer. */
export function questSetup(): SignedEvent[] {
  const steward = holder("steward");
  return [
    proposed(holder("gallant"), MATRIX_QUEST),
    makeEvent({
      type: EVENT.questPublished,
      by: steward.keys,
      entity: MATRIX_QUEST,
      lamport: PROPOSE_LAMPORT + 1,
      auth: steward.circleGrant,
      fields: { order: false },
    }),
  ];
}

export const QUEST_CELLS: Partial<Record<Action, Cell>> = {
  propose_quest: (h) => [proposed(h, entityId(label(h, "quest")))],
  join_quests: (h) => [
    makeEvent({
      type: EVENT.questJoined,
      by: h.keys,
      entity: MATRIX_QUEST,
      lamport: JOIN_LAMPORT,
      auth: h.circleGrant,
      fields: { joined: true },
    }),
  ],
};
