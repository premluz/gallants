// ADR-026, decision 6: places and the waiting list follow protocol order, so the
// state is the same whatever order the events arrive in (REQ-025).
import fc from "fast-check";
import { expect, test } from "vitest";
import type { SignedEvent } from "../envelope.ts";
import { compareEvents } from "../order.ts";
import { reduceEvents } from "../reduce.ts";
import { shuffled } from "../testing/arbitraries.ts";
import { BRAN, DARA, EDDA, ROOT } from "../testing/fixtures.ts";
import {
  answered,
  CIRCLE_LOG,
  MUSTER,
  publishedMuster,
} from "../testing/questEvents.ts";
import { MUSTER_ANSWERS } from "./forms.ts";

const reduce = (events: readonly SignedEvent[]) =>
  reduceEvents([...CIRCLE_LOG, ...events], ROOT.publicKey);
const musterOf = (events: readonly SignedEvent[]) => {
  const muster = reduce(events).quests.musters[MUSTER];
  if (muster === undefined) throw new Error("no Muster");
  return muster;
};
const FIRST_ANSWER = 4;

test("two members taking the last place offline resolve the same way everywhere", () => {
  const dara = answered(DARA, FIRST_ANSWER, "going");
  const edda = answered(EDDA, FIRST_ANSWER, "going");
  const [first, second] = [dara, edda].sort(compareEvents);
  if (first === undefined || second === undefined) throw new Error("none");
  const base = publishedMuster({ capacity: 1 });
  for (const order of [
    [dara, edda],
    [edda, dara],
  ]) {
    const muster = musterOf([...base, ...order]);
    expect(muster.places).toEqual([first.header.author]);
    expect(muster.waiting).toEqual([second.header.author]);
  }
});

test("a freed place goes to the first in line", () => {
  const events = [
    ...publishedMuster({ capacity: 1 }),
    answered(BRAN, 4, "going"),
    answered(DARA, 5, "going"),
    answered(EDDA, 6, "going"),
    answered(BRAN, 7, "maybe"),
  ];
  const muster = musterOf(events);
  expect(muster.places).toEqual([DARA.publicKey]);
  expect(muster.waiting).toEqual([EDDA.publicKey]);
  expect(muster.answers[BRAN.publicKey]).toBe("maybe");
});

const member = fc.constantFrom(BRAN, DARA, EDDA);
const answers = fc.array(
  fc.tuple(
    member,
    fc.integer({ min: 4, max: 8 }),
    fc.constantFrom(...MUSTER_ANSWERS),
  ),
  { maxLength: 12 },
);
const setup = fc
  .tuple(fc.integer({ min: 0, max: 3 }), answers)
  .chain(([capacity, given]) => {
    const events = [
      ...publishedMuster({ capacity }),
      ...given.map(([who, lamport, answer]) => answered(who, lamport, answer)),
    ];
    return fc.tuple(
      fc.constant(capacity),
      fc.constant(events),
      shuffled(events),
    );
  });

test("places and the waiting list are independent of arrival order", () => {
  fc.assert(
    fc.property(setup, ([capacity, events, arrived]) => {
      const muster = musterOf(events);
      expect(musterOf(arrived)).toEqual(muster);
      const going = Object.entries(muster.answers)
        .filter(([, answer]) => answer === "going")
        .map(([persona]) => persona);
      expect([...muster.places, ...muster.waiting].sort()).toEqual(
        going.sort(),
      );
      if (capacity > 0)
        expect(muster.places.length).toBeLessThanOrEqual(capacity);
      if (capacity === 0) expect(muster.waiting).toEqual([]);
    }),
  );
});
