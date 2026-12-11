// Quests and Musters on any storage (ADR-026, decisions 4, 6, 7 and 9), as a plain
// function so test:postgres runs the same checks as quests.test.ts does on SQLite.
// Bran proposes, Edda stewards, Dara and later Cato answer, Alda is a member of the
// Order outside the Circle. Every title and place is invented.
import {
  EVENT,
  type JsonObject,
  type KeyPair,
  type SignedEvent,
} from "@gallants/protocol";
import {
  ALDA,
  BRAN,
  CATO,
  CIRCLE,
  DARA,
  EDDA,
  entityId,
  foundingGallant,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import type { Keep } from "../keep.ts";
import { searchQuests } from "../questRoutes.ts";
import { allIds, found } from "./harness.ts";
import { member } from "./scenario.ts";

export const QUEST = entityId("keep-quest");
export const MUSTER = entityId("keep-muster");
const ORDER_WIDE = "circle+members";

function ensure(condition: boolean, message: string): void {
  if (!condition) throw new Error(`quest scenario: ${message}`);
}

async function status(keep: Keep, event: SignedEvent): Promise<string> {
  const [decided] = await keep.push([event]);
  if (decided === undefined) throw new Error("quest scenario: no outcome");
  return decided.status === "rejected" ? decided.reason : decided.status;
}

// Joined after the founding Charter opens the door (Q-027), with Gallant status.
const GALLANTS = [BRAN, EDDA].flatMap((person) => [
  member(person),
  foundingGallant(person),
]);
const STEWARD = makeEvent({
  type: EVENT.roleGranted,
  by: ROOT,
  entity: entityId("keep-quest-steward"),
  lamport: 1,
  fields: { grantee: EDDA.publicKey, role: "steward" },
});
const grantOf = (person: KeyPair) =>
  GALLANTS.find((event) => event.payload?.grantee === person.publicKey);

type At = { entity: string; visibility?: string; auth?: SignedEvent };

function on(
  type: string,
  by: KeyPair,
  lamport: number,
  fields: JsonObject,
  at: At,
) {
  return makeEvent({ type, by, lamport, fields, ...at });
}

const proposal = (extra: JsonObject) => ({
  title: "Mend the Millbrook fences",
  description: "Invented work on an invented green",
  crafts: ["carpentry"],
  cell: "u33dc",
  capacity: 0,
  order: false,
  ...extra,
});

const bran = grantOf(BRAN);
const QUEST_AT: At = { entity: QUEST, visibility: ORDER_WIDE };
const MUSTER_AT: At = { entity: MUSTER };
export const PROPOSED = on(
  EVENT.questProposed,
  BRAN,
  4,
  proposal({ order: true }),
  { ...QUEST_AT, ...(bran === undefined ? {} : { auth: bran }) },
);
const LISTED = on(
  EVENT.questPublished,
  EDDA,
  5,
  { order: true },
  {
    ...QUEST_AT,
    auth: STEWARD,
  },
);
const MUSTERED = on(
  EVENT.musterProposed,
  BRAN,
  6,
  proposal({ capacity: 1, starts: 1_000, zone: "Europe/Berlin" }),
  { ...MUSTER_AT, ...(bran === undefined ? {} : { auth: bran }) },
);
const MUSTER_LISTED = on(
  EVENT.musterPublished,
  EDDA,
  7,
  { order: false },
  {
    ...MUSTER_AT,
    auth: STEWARD,
  },
);
const answer = (by: KeyPair, lamport: number) =>
  on(EVENT.musterAnswered, by, lamport, { answer: "going" }, MUSTER_AT);
export const PLACED = on(
  EVENT.musterPlaced,
  BRAN,
  10,
  { address: "1 Invented Lane", point: "u33dc0b1x" },
  { ...MUSTER_AT, visibility: "attendees" },
);

async function refusals(keep: Keep): Promise<void> {
  const bySquire = on(EVENT.questProposed, DARA, 4, proposal({}), {
    entity: entityId("keep-squire-quest"),
  });
  ensure(
    (await status(keep, bySquire)) === "unauthorized",
    "a Squire proposed",
  );
  const orphan = on(
    EVENT.musterProposed,
    BRAN,
    4,
    proposal({ starts: 1, zone: "UTC", quest: entityId("no-such-quest") }),
    {
      entity: entityId("keep-orphan"),
      ...(bran === undefined ? {} : { auth: bran }),
    },
  );
  ensure((await status(keep, orphan)) === "no_quest", "a Muster with no Quest");
}

async function reads(keep: Keep, persona: KeyPair): Promise<string[]> {
  const listed = (await keep.scopesFor(persona.publicKey)).includes(CIRCLE);
  return listed ? allIds(keep, CIRCLE, persona.publicKey) : [];
}

async function orderWide(keep: Keep): Promise<void> {
  ensure((await status(keep, PROPOSED)) === "accepted", "the proposal");
  ensure(!(await reads(keep, ALDA)).includes(PROPOSED.id), "served unlisted");
  ensure((await status(keep, LISTED)) === "accepted", "the listing");
  const alda = await reads(keep, ALDA);
  ensure(alda.includes(PROPOSED.id) && alda.includes(LISTED.id), "not served");
  ensure(!alda.includes(STEWARD.id), "a member of the Order read the Circle");
  ensure((await reads(keep, CATO)).length === 0, "served to no one's member");
}

async function attendees(keep: Keep): Promise<void> {
  const events = [MUSTERED, MUSTER_LISTED, answer(DARA, 8)];
  for (const event of events) {
    ensure((await status(keep, event)) === "accepted", "the Muster");
  }
  ensure((await status(keep, member(CATO, 8))) === "accepted", "Cato joins");
  ensure((await status(keep, answer(CATO, 9))) === "accepted", "Cato answers");
  const placed = await status(keep, PLACED);
  ensure(placed === "accepted", `the place: ${placed}`);
  const placeFor = async (person: KeyPair) =>
    (await reads(keep, person)).includes(PLACED.id);
  ensure(await placeFor(DARA), "the place kept from the one going");
  ensure(await placeFor(EDDA), "the place kept from the Steward");
  ensure(!(await placeFor(CATO)), "the place served to the one waiting");
}

async function search(keep: Keep): Promise<void> {
  const entities = async (persona: KeyPair, kind?: "muster") =>
    (
      await searchQuests(
        keep,
        persona.publicKey,
        kind === undefined ? {} : { kind },
      )
    ).map((listing) => listing.entity);
  const dara = await entities(DARA);
  ensure(dara.length === 2 && dara.includes(MUSTER), "a member's search");
  ensure((await entities(DARA, "muster")).join() === MUSTER, "kind filter");
  ensure((await entities(ALDA)).join() === QUEST, "the Order's search");
  ensure((await entities(CATO)).length === 2, "a new member's search");
}

/** Refusals, Order-wide serving, the `attendees` place and the search. */
export async function questScenario(keep: Keep): Promise<string> {
  await found(keep);
  for (const event of [...GALLANTS, STEWARD]) {
    ensure((await status(keep, event)) === "accepted", "the setup");
  }
  await refusals(keep);
  await orderWide(keep);
  await attendees(keep);
  await search(keep);
  return "refused, listed Order-wide, place kept for attendees, searched";
}
