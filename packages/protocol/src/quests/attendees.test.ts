// ADR-026, decision 7: an `attendees` place is read by the Muster's organizers, the
// Circle's Stewards and the members holding a place, and by no one waiting.
import { expect, test } from "vitest";
import { EVENT } from "../events.ts";
import { reduceEvents } from "../reduce.ts";
import {
  ALDA,
  BRAN,
  CATO,
  CIRCLE,
  DARA,
  EDDA,
  ROOT,
} from "../testing/fixtures.ts";
import {
  answered,
  CIRCLE_LOG,
  MUSTER,
  on,
  publishedMuster,
} from "../testing/questEvents.ts";
import { canRead, namesAttendees, scopeReaders } from "../visibility.ts";
import { attendeesOf } from "./answers.ts";

const NO_ONE = new Set<string>();

test("the place is read by organizers, Stewards and those holding a place", () => {
  const place = on(
    EVENT.musterPlaced,
    BRAN,
    6,
    { address: "1 Invented Lane", point: "u33dc0b1x" },
    { entity: MUSTER, visibility: "attendees" },
  );
  const events = [
    ...CIRCLE_LOG,
    ...publishedMuster({ capacity: 1 }),
    answered(DARA, 4, "going"),
    answered(EDDA, 5, "going"),
    place,
  ];
  const attendees = attendeesOf(
    reduceEvents(events, ROOT.publicKey).quests,
    MUSTER,
  );
  const readers = scopeReaders(events, CIRCLE, ROOT.publicKey);
  const reads = (persona: string) =>
    canRead(place, persona, readers, NO_ONE, attendees);
  expect(namesAttendees(place.header.visibility)).toBe(true);
  expect(reads(BRAN.publicKey)).toBe(true);
  expect(reads(ALDA.publicKey)).toBe(true);
  expect(reads(DARA.publicKey)).toBe(true);
  expect(reads(EDDA.publicKey)).toBe(false);
  expect(reads(CATO.publicKey)).toBe(false);
  expect(canRead(place, DARA.publicKey, readers, NO_ONE)).toBe(false);
});
