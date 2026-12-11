// Writes to Quests and Musters (ADR-026, decisions 2, 6 and 7), each kept on the device
// first and sent with the next sync, so proposing and answering work offline
// (decision 10). Each event carries its proposal's audience (decision 3).
import {
  EVENT,
  type Hex,
  type JsonObject,
  type Listing,
  type ListingKind,
  MAX_CRAFTS,
  type MusterAnswer,
} from "@gallants/protocol";
import { randomId } from "../account/profileEvent.ts";
import {
  type CircleDeps,
  createCircleWriter,
} from "../circles/circleWriter.ts";
import type {
  QuestItem,
  QuestRights,
  QuestsView,
} from "../store/questMessages.ts";

/** Every Quest and Muster event a proposal for Order-wide listing begets. */
const ORDER_WIDE = "circle+members";
const CIRCLE = "circle";
const ATTENDEES = "attendees";

export type Proposal = {
  kind: ListingKind;
  title: string;
  description: string;
  crafts: string[];
  cell: string;
  capacity: number;
  /** Asks a Steward to list it Order-wide. */
  order: boolean;
  starts: number | null;
  ends: number | null;
  /** A Muster's IANA zone. */
  zone: string | null;
  /** The Quest a Muster belongs to. */
  quest: Hex | null;
};

export type QuestDeps = CircleDeps & { keepUrl: string };

export class ProposalError extends Error {
  constructor(what: string) {
    super(`Quests: ${what}`);
    this.name = "ProposalError";
  }
}

const audienceOf = (asked: boolean) => (asked ? ORDER_WIDE : CIRCLE);

/** Only the fields a proposal holds; a Muster needs its start and zone. */
export function proposalPayload(p: Proposal): JsonObject {
  const title = p.title.trim();
  if (title === "") throw new ProposalError("give it a title");
  if (p.crafts.length > MAX_CRAFTS) {
    throw new ProposalError(`ask for at most ${MAX_CRAFTS} crafts`);
  }
  const { description, crafts, cell, capacity, order } = p;
  const common = { title, description: description.trim(), crafts, cell };
  const payload: JsonObject = { ...common, capacity, order };
  if (p.ends !== null) payload.ends = p.ends;
  if (p.kind === "quest") {
    if (p.starts !== null) payload.starts = p.starts;
    return payload;
  }
  if (p.starts === null || p.zone === null) {
    throw new ProposalError("a Muster needs a start and a time zone");
  }
  if (p.quest !== null) payload.quest = p.quest;
  return { ...payload, starts: p.starts, zone: p.zone };
}

export function createQuestService(deps: QuestDeps) {
  const writer = createCircleWriter(deps);

  async function write(
    persona: Hex,
    scope: string,
    what: { type: string; entity: Hex; auth: Hex | null; visibility: string },
    payload: JsonObject,
    after: number,
  ): Promise<void> {
    const by = await writer.keysOf(persona);
    await writer.record(by, scope, what, payload, after);
  }

  const on = (item: QuestItem, type: string, auth: Hex | null) => ({
    type,
    entity: item.entity,
    auth,
    visibility: audienceOf(item.asked),
  });

  return {
    async view(): Promise<QuestsView> {
      const { named, masked } = await writer.personas();
      const store = await deps.store();
      return store.quests([named.publicKey, masked.publicKey]);
    },
    async propose(rights: QuestRights, proposal: Proposal): Promise<void> {
      const type =
        proposal.kind === "quest" ? EVENT.questProposed : EVENT.musterProposed;
      const what = {
        type,
        entity: randomId(),
        auth: rights.proposeGrant,
        visibility: audienceOf(proposal.order),
      };
      const payload = proposalPayload(proposal);
      await write(rights.persona, rights.scope, what, payload, 0);
    },
    async publish(item: QuestItem, rights: QuestRights, order: boolean) {
      const type =
        item.kind === "quest" ? EVENT.questPublished : EVENT.musterPublished;
      const what = on(item, type, rights.stewardGrant);
      await write(rights.persona, item.scope, what, { order }, item.lamport);
    },
    async join(item: QuestItem, rights: QuestRights, joined: boolean) {
      const what = on(item, EVENT.questJoined, rights.joinGrant);
      await write(rights.persona, item.scope, what, { joined }, item.lamport);
    },
    async answer(item: QuestItem, rights: QuestRights, answer: MusterAnswer) {
      const what = on(item, EVENT.musterAnswered, rights.joinGrant);
      await write(rights.persona, item.scope, what, { answer }, item.lamport);
    },
    /** An organizer needs no grant; a Steward cites theirs. */
    async place(
      item: QuestItem,
      rights: QuestRights,
      where: { address: string; point: string; forAttendees: boolean },
    ) {
      const auth = item.isOrganizer ? null : rights.stewardGrant;
      const visibility = where.forAttendees ? ATTENDEES : CIRCLE;
      const what = { ...on(item, EVENT.musterPlaced, auth), visibility };
      const payload = { address: where.address.trim(), point: where.point };
      await write(rights.persona, item.scope, what, payload, item.lamport);
    },
    /** The Keep's search as `persona`, including what is listed Order-wide. */
    async searchKeep(persona: Hex, query: URLSearchParams): Promise<Listing[]> {
      const identity = await writer.keysOf(persona);
      return (await deps.store()).searchKeep(deps.keepUrl, identity, query);
    },
  };
}

export type QuestService = ReturnType<typeof createQuestService>;
