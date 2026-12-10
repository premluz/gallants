// ADR-023, decisions 1 to 4 and what each reader is served: cards, confirmed crafts,
// the roster, and reducing with only the events a Gallant or a member holds.
import { expect, test } from "vitest";
import { rosterOf } from "../dispatch/roster.ts";
import type { SignedEvent } from "../envelope.ts";
import { reduceEvents } from "../reduce.ts";
import { EVENT } from "../schemas.ts";
import { grantRole, leave } from "../testing/circleEvents.ts";
import {
  dispatchFounding,
  onSummons,
  openCall,
  recordDeed,
  summon,
} from "../testing/dispatchEvents.ts";
import {
  ALDA,
  BRAN,
  briefFields,
  CATO,
  CIRCLE,
  DARA,
  EDDA,
  entityId,
  makeEvent,
  ROOT,
} from "../testing/fixtures.ts";
import { canRead, participantsOf, scopeReaders } from "../visibility.ts";
import { cardEntity } from "./cards.ts";

const CALL = entityId("c-call");
const SUMMONS = entityId("c-summons");
const steward = grantRole(ROOT, BRAN, "steward", 1);

const reduce = (...events: SignedEvent[]) =>
  reduceEvents([...dispatchFounding, steward, ...events], ROOT.publicKey);

function card(
  by: typeof ALDA,
  lamport: number,
  fields: Record<string, string>,
  visibility = "circle",
) {
  return makeEvent({
    type: EVENT.profileSet,
    by,
    entity: cardEntity(CIRCLE, by.publicKey),
    lamport,
    visibility,
    fields: { fields },
  });
}

const confirmed = (member: typeof ALDA, craft: string, by = BRAN) =>
  makeEvent({
    type: EVENT.craftConfirmed,
    by,
    entity: entityId(`confirmed-${craft}`),
    lamport: 3,
    fields: { member: member.publicKey, craft },
    ...(by === BRAN ? { auth: steward } : {}),
  });

test("a card is a member's own, merged field by field; an empty field is unset", () => {
  const stray = makeEvent({
    type: EVENT.profileSet,
    by: ALDA,
    entity: entityId("not-the-card"),
    lamport: 2,
    fields: { fields: { alias: "Stray" } },
  });
  const outsider = card(ROOT, 2, { alias: "No member" });
  const state = reduce(
    card(ALDA, 2, { name: "Alda", area: "u3h4g", "craft:nursing": "expert" }),
    card(ALDA, 3, { area: "u3h4h", "craft:nursing": "" }),
    card(ALDA, 2, { "availability:now": "2026-12-10" }, "role:marshal"),
    stray,
    outsider,
  );
  expect(state.cards).toEqual({
    [ALDA.publicKey]: {
      fields: { name: "Alda", area: "u3h4h", "availability:now": "2026-12-10" },
    },
  });
  expect(state.skipped).toMatchObject({
    [stray.id]: "not_card_entity",
    [outsider.id]: "not_a_member",
  });
  expect(state.profiles).toEqual({});
});

test("the roster joins card, visor, status, confirmed crafts and Deeds; leaving ends it", () => {
  const forged = confirmed(ALDA, "midwifery", DARA);
  const events = [
    card(ALDA, 2, { name: "Alda" }),
    card(EDDA, 2, { alias: "Edda" }),
    confirmed(ALDA, "nursing"),
    forged,
    recordDeed(entityId("c-deed"), SUMMONS, ALDA, 9),
  ];
  const state = reduce(...events);
  const roster = rosterOf(state);
  expect(roster.map((entry) => entry.persona)).toEqual(
    [ALDA, BRAN, CATO, DARA, EDDA].map((p) => p.publicKey).sort(),
  );
  const entryOf = (person: typeof ALDA, from = roster) =>
    from.find((entry) => entry.persona === person.publicKey);
  expect(entryOf(ALDA)).toMatchObject({
    visor: "named",
    isGallant: true,
    fields: { name: "Alda" },
    confirmed: ["nursing"],
    deeds: 1,
  });
  expect(entryOf(EDDA)).toMatchObject({ visor: "masked", isGallant: true });
  expect(entryOf(DARA)).toMatchObject({
    isGallant: false,
    fields: {},
    deeds: 0,
  });
  expect(state.skipped[forged.id]).toBe("unauthorized");

  const gone = rosterOf(reduce(...events, leave(EDDA, 5)));
  expect(entryOf(EDDA, gone)).toBeUndefined();
});

test("who reads what: a Gallant no Call and no other's Summons; a member no availability", () => {
  const call = openCall(CALL);
  const own = summon(SUMMONS, CALL, ALDA);
  const others = summon(entityId("c-other"), CALL, DARA);
  const availability = card(
    DARA,
    2,
    { "availability:now": "x" },
    "role:marshal",
  );
  const readers = scopeReaders(dispatchFounding, CIRCLE, ROOT.publicKey);
  const reads = (event: SignedEvent, who: typeof ALDA) =>
    canRead(event, who.publicKey, readers, participantsOf([event]));
  const opening = call.at(-1);
  if (opening === undefined) throw new Error("no Call was opened");
  expect([opening, others, availability].map((e) => reads(e, ALDA))).toEqual([
    false,
    false,
    false,
  ]);
  expect(reads(own, ALDA)).toBe(true);
  expect(
    [opening, own, others, availability].map((e) => reads(e, CATO)),
  ).toEqual([true, true, true, true]);
  expect(reads(card(DARA, 2, { alias: "Dara" }), ALDA)).toBe(true);
});

test("a reader served less still reduces: the Gallant without the Call, a member with only the Deed", () => {
  const steps = [
    summon(SUMMONS, CALL, ALDA),
    onSummons(SUMMONS, { type: EVENT.summonsAccepted, lamport: 7, by: ALDA }),
    onSummons(SUMMONS, {
      type: EVENT.summonsConfirmed,
      lamport: 8,
      fields: briefFields(),
    }),
    onSummons(SUMMONS, { type: EVENT.summonsDone, lamport: 9, by: ALDA }),
  ];
  const deed = recordDeed(entityId("c-deed"), SUMMONS, ALDA, 10);
  const gallant = reduce(...steps, deed);
  expect(gallant.calls).toEqual({});
  expect(gallant.summonses[SUMMONS]).toMatchObject({
    status: "done",
    brief: briefFields().fields,
    deed: deed.header.entity,
  });
  const member = reduce(deed);
  expect(member.summonses).toEqual({});
  expect(Object.values(member.deeds)).toEqual([
    expect.objectContaining({ gallant: ALDA.publicKey, summons: SUMMONS }),
  ]);
});
