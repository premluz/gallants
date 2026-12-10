// ADR-023 in the reducers: who may be summoned, places and their confirmations, the
// Deed, and a Call closed.
import { expect, test } from "vitest";
import type { SignedEvent } from "../envelope.ts";
import { reduceEvents } from "../reduce.ts";
import { EVENT } from "../schemas.ts";
import {
  dispatchFounding,
  marshalGrant,
  onSummons,
  openCall,
  summon,
} from "../testing/dispatchEvents.ts";
import {
  ALDA,
  BRAN,
  briefFields,
  CATO,
  DARA,
  EDDA,
  entityId,
  makeEvent,
  ROOT,
  summonsFields,
} from "../testing/fixtures.ts";

const CALL = entityId("d-call");
const ONE = entityId("s-one");
const TWO = entityId("s-two");
const THREE = entityId("s-three");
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
const close = (lamport: number) =>
  makeEvent({
    type: EVENT.callClosed,
    by: CATO,
    entity: CALL,
    lamport,
    auth: marshalGrant,
    fields: { outcome: "done" },
  });

test("a Squire is summoned to an ordinary Call; a sensitive one needs a named Gallant", () => {
  const sensitive = entityId("d-sensitive");
  const toSquire = summon(ONE, CALL, DARA);
  const squire = summon(TWO, sensitive, DARA);
  const masked = summon(THREE, sensitive, EDDA);
  const named = summon(entityId("s-four"), sensitive, ALDA);
  const state = reduce(
    ...call,
    ...openCall(sensitive, { sensitive: "yes" }),
    toSquire,
    squire,
    masked,
    named,
  );
  expect(state.summonses[ONE]).toMatchObject({
    status: "sent",
    subject: DARA.publicKey,
    call: CALL,
  });
  expect(state.summonses[named.header.entity]?.status).toBe("sent");
  expect(state.skipped).toMatchObject({
    [squire.id]: "not_summonable",
    [masked.id]: "not_summonable",
  });
});

test("a Summons needs a Marshal, a standing member and a Call that stands and is open", () => {
  const notMarshal = makeEvent({
    type: EVENT.summonsSent,
    by: BRAN,
    entity: ONE,
    lamport: 6,
    fields: summonsFields(CALL, ALDA.publicKey),
  });
  const stranger = summon(TWO, CALL, ROOT);
  const noCall = summon(THREE, entityId("d-other"), ALDA);
  // An opening event this reader holds for a Call no qualification names.
  const [, , , unqualified] = openCall(entityId("d-other"));
  const late = summon(entityId("s-late"), CALL, ALDA, 9);
  const state = reduce(
    ...call,
    ...(unqualified === undefined ? [] : [unqualified]),
    notMarshal,
    stranger,
    noCall,
    close(8),
    late,
  );
  expect(state.summonses).toEqual({});
  expect(state.skipped).toMatchObject({
    [notMarshal.id]: "unauthorized",
    [stranger.id]: "not_summonable",
    [noCall.id]: "no_call",
    [late.id]: "closed",
  });
  expect(state.calls[CALL]).toMatchObject({
    status: "closed",
    outcome: "done",
  });
});

test("TEST-026 (protocol): three accept a Call needing one; one confirmation stands", () => {
  const events = [
    ...call,
    summon(ONE, CALL, ALDA),
    summon(TWO, CALL, DARA),
    summon(THREE, CALL, EDDA),
    accept(ONE, ALDA),
    accept(TWO, DARA),
    accept(THREE, EDDA),
  ];
  const first = confirm(ONE, 8);
  const second = confirm(TWO, 9);
  const state = reduce(...events, second, first);
  expect(state.summonses[ONE]).toMatchObject({
    status: "confirmed",
    brief: briefFields().fields,
  });
  expect(state.summonses[TWO]).toMatchObject({
    status: "accepted",
    brief: null,
  });
  expect(state.skipped[second.id]).toBe("superseded");
  expect(state.calls[CALL]?.taken).toBe(1);

  // The confirmed Gallant steps back: the place is free for the next confirmation.
  const back = onSummons(ONE, by(ALDA, EVENT.summonsDeclined, 10));
  const third = confirm(THREE, 11);
  const after = reduce(...events, first, second, back, third);
  expect(after.summonses[ONE]?.status).toBe("declined");
  expect(after.summonses[THREE]?.status).toBe("confirmed");
  expect(after.calls[CALL]?.taken).toBe(1);
});
