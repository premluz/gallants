// ADR-023 in the reducers: what a Gallant releases, notes on a Summons, and the Deed.
import { expect, test } from "vitest";
import type { SignedEvent } from "../envelope.ts";
import { reduceEvents } from "../reduce.ts";
import { EVENT } from "../schemas.ts";
import {
  dispatchFounding,
  onSummons,
  openCall,
  recordDeed,
  summon,
} from "../testing/dispatchEvents.ts";
import {
  ALDA,
  briefFields,
  CATO,
  DARA,
  entityId,
  makeEvent,
  ROOT,
} from "../testing/fixtures.ts";

const CALL = entityId("d-call");
const ONE = entityId("s-one");
const DEED = entityId("d-deed");
const call = openCall(CALL);

const reduce = (...events: SignedEvent[]) =>
  reduceEvents([...dispatchFounding, ...events], ROOT.publicKey);
const by = (
  person: typeof ALDA,
  type: string,
  lamport: number,
  fields = {},
) => ({ type, lamport, by: person, fields });
const accept = (summons: string, person: typeof ALDA, lamport = 7) =>
  onSummons(summons, by(person, EVENT.summonsAccepted, lamport));
const confirm = (summons: string, lamport: number) =>
  onSummons(summons, {
    type: EVENT.summonsConfirmed,
    lamport,
    fields: briefFields(),
  });

test("acceptance releases a contact; notes pass both ways; only the Gallant answers", () => {
  const accepted = onSummons(
    ONE,
    by(ALDA, EVENT.summonsAccepted, 7, { contact: "Invented number" }),
  );
  const forged = accept(ONE, DARA, 7);
  const note = (person: typeof ALDA | undefined, lamport: number) =>
    onSummons(ONE, {
      type: EVENT.summonsNote,
      lamport,
      fields: { text: `Invented note ${lamport}` },
      ...(person === undefined ? {} : { by: person }),
    });
  const outsider = note(DARA, 10);
  const state = reduce(
    ...call,
    summon(ONE, CALL, ALDA),
    accepted,
    forged,
    note(undefined, 8),
    note(ALDA, 9),
    outsider,
  );
  expect(state.summonses[ONE]).toMatchObject({
    status: "accepted",
    contact: "Invented number",
  });
  expect(state.summonses[ONE]?.notes.map((n) => n.author)).toEqual([
    CATO.publicKey,
    ALDA.publicKey,
  ]);
  expect(state.skipped).toMatchObject({
    [forged.id]: "unauthorized",
    [outsider.id]: "unauthorized",
  });
});

test("a Deed is recorded only for a Summons its Gallant marked done, and once", () => {
  const walked = [
    ...call,
    summon(ONE, CALL, ALDA),
    accept(ONE, ALDA),
    confirm(ONE, 8),
  ];
  const early = recordDeed(DEED, ONE, ALDA, 9);
  expect(reduce(...walked, early).skipped[early.id]).toBe("no_summons");

  const done = onSummons(
    ONE,
    by(ALDA, EVENT.summonsDone, 9, { note: "Invented thanks" }),
  );
  const deed = recordDeed(DEED, ONE, ALDA, 10);
  const again = recordDeed(entityId("d-again"), ONE, ALDA, 11);
  const wrong = recordDeed(entityId("d-wrong"), ONE, DARA, 10);
  const withdrawn = onSummons(ONE, {
    type: EVENT.summonsWithdrawn,
    lamport: 12,
  });
  const state = reduce(...walked, done, deed, again, wrong, withdrawn);
  expect(state.summonses[ONE]).toMatchObject({
    status: "done",
    doneNote: "Invented thanks",
    deed: DEED,
  });
  expect(Object.keys(state.deeds)).toEqual([DEED]);
  expect(state.skipped).toMatchObject({
    [again.id]: "superseded",
    [withdrawn.id]: "superseded",
  });
  // Named for another Gallant: refused whichever of the two sorts first.
  expect(["no_summons", "superseded"]).toContain(state.skipped[wrong.id]);
});

test("the reporter says whether help arrived, once the Report is qualified", () => {
  const report = entityId(`report-of-${CALL}`);
  const feedback = (person: typeof ALDA, lamport: number, helped: string) =>
    makeEvent({
      type: EVENT.reportFeedback,
      by: person,
      entity: report,
      lamport,
      visibility: "role:warden+role:marshal+participants",
      fields: { helped, note: "Invented thanks" },
    });
  const early = feedback(DARA, 3, "yes");
  const stranger = feedback(ALDA, 6, "yes");
  const state = reduce(
    ...call,
    early,
    stranger,
    feedback(DARA, 6, "no"),
    feedback(DARA, 7, "yes"),
  );
  expect(state.reports[report]?.status).toBe("qualified");
  expect(state.reportRecords[report]?.helped).toBe("yes");
  expect(state.calls[CALL]?.helped).toBe("yes");
  // A Marshal is served the qualification, the Call and the feedback, not the Report.
  const forMarshal = [...call, early, feedback(DARA, 6, "no")].filter(
    ({ header }) => header.type !== EVENT.reportSubmitted,
  );
  const marshal = reduce(...forMarshal);
  expect(marshal.reports[report]).toBeUndefined();
  expect(marshal.calls[CALL]?.helped).toBe("no");
  expect(state.reportRecords[report]?.steps.at(-1)).toMatchObject({
    type: EVENT.reportFeedback,
    text: "Invented thanks",
  });
  expect(state.skipped).toMatchObject({
    [early.id]: "superseded",
    [stranger.id]: "unauthorized",
  });
});

test("acceptances take turns in protocol order, whatever order they arrive in", () => {
  const TWO = entityId("s-two");
  const events = [
    ...call,
    summon(ONE, CALL, ALDA),
    summon(TWO, CALL, DARA),
    summon(entityId("s-unanswered"), CALL, CATO),
    accept(TWO, DARA, 7),
    accept(ONE, ALDA, 8),
  ];
  for (const state of [reduce(...events), reduce(...events.toReversed())]) {
    expect(state.summonses[TWO]?.turn).toBe(0);
    expect(state.summonses[ONE]?.turn).toBe(1);
    expect(state.summonses[entityId("s-unanswered")]?.turn).toBeNull();
  }
});
