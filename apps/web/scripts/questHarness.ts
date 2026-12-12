// What the Quest evidence run (TEST-018, TEST-026) plays from outside the browser: Bran,
// the Chapter's Steward, proposes and publishes two Quests and a Muster at different
// distances and dates, and the Keep's ranked search is read back for the comparison.
import {
  AREA_PRECISION,
  EVENT,
  encodeCell,
  type JsonObject,
  type SignedEvent,
} from "@gallants/protocol";
import { BRAN, entityId } from "@gallants/protocol/testing";
import { HttpTransport } from "@gallants/store";
import { PLACES } from "../src/fixtures.ts";
import { parseListings } from "../src/store/questMessages.ts";
import { isGrantTo, topOf } from "./chronicleHarness.ts";
import { push, signed } from "./circleHarness.ts";
import { chapterCell, SCOPE, wardenReads } from "./reportHarness.ts";

// Invented, like every name in the fixtures. No digits, so no contact check fires.
export const TITLES = {
  far: "Invented Quest: clear the far side of Fenwick Cross",
  later: "Invented Quest: repaint the Old Town benches",
  muster: "Invented Muster: the Old Town lantern walk",
  proposed: "Invented Quest: one pair of hands for the hall roof",
} as const;
const DAY_MS = 24 * 60 * 60 * 1000;
const ZONE = "Europe/London";
const FAR_PLACE = PLACES[3];

type Seeded = {
  label: string;
  type: string;
  published: string;
  fields: JsonObject;
};

function farCell(): string {
  if (FAR_PLACE === undefined)
    throw new Error("the fixtures list no far place");
  return encodeCell(FAR_PLACE, AREA_PRECISION);
}

function seeds(now: number): Seeded[] {
  const quest = (title: string, cell: string, days: number): JsonObject => ({
    title,
    description: "Invented work for the evidence run",
    crafts: [],
    cell,
    capacity: 0,
    order: false,
    starts: now + days * DAY_MS,
  });
  const muster = quest(TITLES.muster, chapterCell(), 2);
  return [
    {
      label: "far",
      type: EVENT.questProposed,
      published: EVENT.questPublished,
      fields: quest(TITLES.far, farCell(), 1),
    },
    {
      label: "later",
      type: EVENT.questProposed,
      published: EVENT.questPublished,
      fields: quest(TITLES.later, chapterCell(), 3),
    },
    {
      label: "muster",
      type: EVENT.musterProposed,
      published: EVENT.musterPublished,
      fields: { ...muster, capacity: 1, zone: ZONE },
    },
  ];
}

/** Bran, as Steward, proposes each one and publishes it to the Circle. */
export async function seedQuests(keep: string): Promise<void> {
  const events = await wardenReads(keep);
  const steward = events.find(isGrantTo(BRAN.publicKey, "steward"));
  if (steward === undefined) throw new Error("Bran holds no Steward grant");
  const top = topOf(events);
  const sent: SignedEvent[] = seeds(Date.now()).flatMap((seed, at) => {
    const where = {
      scope: SCOPE,
      entity: entityId(`quest-evidence-${seed.label}`),
      visibility: "circle",
    };
    const lamport = top + 2 * at + 1;
    const what = (type: string, step: number) => ({
      type,
      lamport: lamport + step,
      auth: steward.id,
    });
    return [
      signed(BRAN, where, what(seed.type, 0), seed.fields),
      signed(BRAN, where, what(seed.published, 1), { order: false }),
    ];
  });
  await push(keep, BRAN, sent);
}

/** The titles the Keep's `GET /quests` ranks for these parameters, in its order. */
export async function keepOrder(
  keep: string,
  params: URLSearchParams,
): Promise<string[]> {
  const transport = new HttpTransport(keep, BRAN);
  const listings = parseListings(await transport.searchQuests(params));
  return listings.map((listing) => listing.title);
}

/** How many times the Keep holds each kind of Quest event, for the checks. */
export async function questEventsOnKeep(keep: string) {
  const events = await wardenReads(keep);
  const count = (type: string) =>
    events.filter((event) => event.header.type === type).length;
  return {
    proposed: count(EVENT.questProposed),
    published: count(EVENT.questPublished) + count(EVENT.musterPublished),
    joined: count(EVENT.questJoined),
    answered: count(EVENT.musterAnswered),
    placed: count(EVENT.musterPlaced),
  };
}
