// Builders for Quest and Muster tests (ADR-026), on the test Circle whose founding key
// is ROOT's. Every title, place and person is invented.
import type { JsonObject } from "../canonical.ts";
import type { KeyPair } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import { grantRole } from "./circleEvents.ts";
import {
  ALDA,
  admitted,
  BRAN,
  CATO,
  DARA,
  EDDA,
  entityId,
  makeEvent,
  namedMember,
  qualified,
  ROOT,
} from "./fixtures.ts";

export const QUEST = entityId("a-quest");
export const MUSTER = entityId("a-muster");

/** ALDA stewards; BRAN, DARA and EDDA are Gallants; CATO is a Squire. */
export const STEWARD = grantRole(ROOT, ALDA, "steward", 1);
const GALLANTS = qualified(BRAN, DARA, EDDA);
export const CIRCLE_LOG: readonly SignedEvent[] = [
  namedMember(ALDA),
  STEWARD,
  ...GALLANTS,
  namedMember(CATO),
  admitted(CATO),
];

/** The Gallant grant each of BRAN, DARA and EDDA acts through. */
export function gallantGrant(person: KeyPair): SignedEvent {
  const grant = GALLANTS.find(
    (event) =>
      event.header.type === EVENT.roleGranted &&
      event.payload?.grantee === person.publicKey,
  );
  if (grant === undefined) throw new Error("not one of the test Gallants");
  return grant;
}

export type On = {
  auth?: SignedEvent;
  visibility?: string;
  scope?: string;
  entity?: string;
};

export function on(
  type: string,
  by: KeyPair,
  lamport: number,
  fields: JsonObject,
  where: On = {},
): SignedEvent {
  const { entity, ...rest } = where;
  return makeEvent({
    type,
    by,
    lamport,
    fields,
    entity: entity ?? QUEST,
    ...rest,
  });
}

export function questFields(overrides: JsonObject = {}): JsonObject {
  return {
    title: "Mend the Millbrook fences",
    description: "Invented work on an invented green",
    crafts: ["carpentry"],
    cell: "u33dc",
    capacity: 0,
    order: false,
    ...overrides,
  };
}

export function musterFields(overrides: JsonObject = {}): JsonObject {
  return {
    ...questFields(),
    starts: 1_000,
    zone: "Europe/Berlin",
    ...overrides,
  };
}

/** BRAN proposes the Quest; ALDA publishes it. */
export function publishedQuest(fields: JsonObject = {}): SignedEvent[] {
  return [
    on(EVENT.questProposed, BRAN, 2, questFields(fields), {
      auth: gallantGrant(BRAN),
    }),
    on(EVENT.questPublished, ALDA, 3, { order: false }, { auth: STEWARD }),
  ];
}

/** BRAN proposes a standing-alone Muster; ALDA publishes it. */
export function publishedMuster(fields: JsonObject = {}): SignedEvent[] {
  const at = { entity: MUSTER };
  return [
    on(EVENT.musterProposed, BRAN, 2, musterFields(fields), {
      ...at,
      auth: gallantGrant(BRAN),
    }),
    on(
      EVENT.musterPublished,
      ALDA,
      3,
      { order: false },
      { ...at, auth: STEWARD },
    ),
  ];
}

export function answered(
  by: KeyPair,
  lamport: number,
  answer: string,
): SignedEvent {
  return on(
    EVENT.musterAnswered,
    by,
    lamport,
    { answer },
    { entity: MUSTER, auth: gallantGrant(by) },
  );
}
