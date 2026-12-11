// TASK-055 on devices (ADR-023, decision 15): a Fellowship's Steward agrees to assist
// the Chapter, its Marshal matches and summons the Fellowship's member, who answers in
// the Chapter's scope, and ending the agreement takes the lent roster away. The Keep's
// part, who is served what, is apps/keep/src/assists.test.ts; here it is played by hand.
import {
  ASSIST_ROSTER_TYPES,
  EVENT,
  foundingKeyOf,
  ORDER_SCOPE,
  type SignedEvent,
} from "@gallants/protocol";
import {
  ALDA,
  CIRCLE,
  entityId,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { BUNDLED_CRAFT_LIST } from "../account/craftList.ts";
import { circleCode } from "../circles/circleEvents.ts";
import { seneschal } from "../reports/testing/chapterSeed.ts";
import { NotAChapterError } from "./assistService.ts";
import {
  candidatesOf,
  fellowshipsOf,
  regulatedIn,
  withLent,
} from "./candidates.ts";
import { chapter, PLACE } from "./testing/chapterCall.ts";
import { registered, relay } from "./testing/relay.ts";

const CHAPTER_CODE = circleCode("chapter", ROOT.publicKey);
const LENT: readonly string[] = [...ASSIST_ROSTER_TYPES, EVENT.redacted];

type Holder = { me: string; events: SignedEvent[] };

/** Hands `to` what `from` holds of `scope` and `to` lacks, where `serves` admits it. */
function hand(
  from: Holder,
  to: Holder,
  scope: string,
  serves: (event: SignedEvent) => boolean,
) {
  const held = new Set(to.events.map((event) => event.id));
  for (const event of from.events) {
    const isNew = event.header.scope === scope && !held.has(event.id);
    if (isNew && serves(event)) to.events.push(event);
  }
}

/** A device that holds the Order's events and nothing of the Chapter. */
async function outsider(alias: string) {
  const device = await registered(alias);
  const kept = device.events.filter((e) => e.header.scope !== CIRCLE);
  device.events.splice(0, device.events.length, ...kept);
  return device;
}

/** A recognized Fellowship founded by Fenn, which Gwen joined through its open door. */
async function fellowship() {
  const fenn = await outsider("Fenn");
  const gwen = await outsider("Gwen");
  const scope = await fenn.circles.found({
    kind: "fellowship",
    name: "Invented Fellowship",
    description: "",
    join: "open",
    coFounders: [],
  });
  const key = foundingKeyOf(scope);
  if (key === null) throw new Error("the Fellowship has no founding key");
  const recognized = makeEvent({
    type: EVENT.circleRecognized,
    by: ALDA,
    entity: entityId("recognition-fellowship"),
    lamport: 3,
    scope: ORDER_SCOPE,
    auth: seneschal,
    fields: { circle: key, kind: "fellowship" },
  });
  for (const device of [fenn, gwen]) device.events.push(recognized);
  // Gwen's join must sort after the Charter to meet its open door (Q-027).
  hand(fenn, gwen, scope, () => true);
  await gwen.circles.join(circleCode("fellowship", key), "named");
  await gwen.roster.syncCards();
  const sync = () => relay([fenn, gwen], [], scope);
  sync();
  return { fenn, gwen, scope, sync, recognized };
}

test("an assisting Fellowship's member is matched, summoned and answers in the Chapter", async () => {
  const { marshal, call } = await chapter([]);
  const { fenn, gwen, scope, sync, recognized } = await fellowship();
  marshal.events.push(recognized);
  const lend = () =>
    hand(fenn, marshal, scope, (e) => LENT.includes(e.header.type));

  await expect(fenn.assists.agree(scope, "not a code")).rejects.toBeInstanceOf(
    NotAChapterError,
  );
  await expect(gwen.assists.agree(scope, CHAPTER_CODE)).rejects.toThrow(
    "no role of yours",
  );
  await fenn.assists.agree(scope, CHAPTER_CODE);
  sync();
  lend();

  const view = await marshal.view();
  expect(view.lent.map((lent) => lent.scope)).toEqual([scope]);
  expect(fellowshipsOf(view).get(gwen.me)).toBe(scope);
  const held = view.calls.find((c) => c.entity === call);
  if (held === undefined) throw new Error("the Marshal holds no Call");
  const regulated = regulatedIn(BUNDLED_CRAFT_LIST);
  const ranked = (of: typeof view) =>
    candidatesOf(of, held, regulated, held.opened, []).candidates.map(
      (candidate) => candidate.entry.persona,
    );
  expect(ranked(view)).not.toContain(gwen.me);
  expect(ranked(withLent(view))).toContain(gwen.me);

  const summons = await marshal.dispatch.summon(CIRCLE, call, gwen.me, scope);
  const onSummons = (event: SignedEvent) => event.header.entity === summons;
  hand(marshal, gwen, CIRCLE, onSummons);
  const [asked] = await gwen.dispatch.mine();
  expect(asked).toMatchObject({ scope: CIRCLE, circle: "" });
  expect(asked?.summons).toMatchObject({ fellowship: scope, brief: null });
  await gwen.dispatch.accept(CIRCLE, summons, "07700 900123");
  hand(gwen, marshal, CIRCLE, onSummons);
  expect(await marshal.dispatch.settle()).toBe(1);
  hand(marshal, gwen, CIRCLE, onSummons);
  const [confirmed] = await gwen.dispatch.mine();
  expect(confirmed?.summons).toMatchObject({ status: "confirmed" });
  expect(confirmed?.summons.brief).toMatchObject({ place: PLACE });
  // The Fellowship's member holds nothing of the Chapter but that Summons.
  const ofChapter = gwen.events.filter((e) => e.header.scope === CIRCLE);
  expect(ofChapter.every(onSummons)).toBe(true);

  const [agreement] = (await fenn.circles.view(scope)).assists;
  if (agreement === undefined) throw new Error("no agreement stands");
  await fenn.assists.end(scope, agreement);
  lend();
  expect((await marshal.view()).lent).toEqual([]);
  expect((await fenn.circles.view(scope)).assists).toEqual([]);
});
