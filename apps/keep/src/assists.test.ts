// TASK-055: a Fellowship assists a Chapter (ADR-023, decision 15). The Chapter's
// Marshal is lent the Fellowship's roster and nothing else, its member is summoned and
// answers in the Chapter's scope, and ending the agreement stops both.
import {
  cardEntity,
  derivePersonaKeys,
  EVENT,
  generateRootSecret,
  type JsonObject,
  type KeyPair,
  membershipEntity,
  ORDER_SCOPE,
  type SignedEvent,
} from "@gallants/protocol";
import {
  ALDA,
  BRAN,
  CATO,
  entityId,
  makeEvent,
  ROOT,
  reportFields,
  summonsFields,
} from "@gallants/protocol/testing";
import { openMemoryDriver } from "@gallants/store/wasm";
import { beforeEach, expect, test } from "vitest";
import { Keep } from "./keep.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import {
  callOf,
  dispatchRoles,
  dispatchStep,
} from "./testing/dispatchEvents.ts";
import { allIds, found } from "./testing/harness.ts";
import { CIRCLE, seneschal } from "./testing/scenario.ts";

// Invented people: Fenn founds the Fellowship, Gwen is its member, Hale is not.
const invented = () => derivePersonaKeys(generateRootSecret()).named;
const FENN = invented();
const GWEN = invented();
const HALE = invented();
const FELLOWSHIP = `circle:${FENN.publicKey}`;
const PLAIN = entityId("a-call");
const SENSITIVE = entityId("a-call-sensitive");
let keep: Keep;

const told = async (...events: SignedEvent[]) =>
  (await keep.push(events)).map((o) => ("reason" in o ? o.reason : o.status));

type Spec = {
  type: string;
  by: KeyPair;
  entity: string;
  lamport: number;
  fields: JsonObject;
  visibility?: string;
};
const inFellowship = (spec: Spec) => makeEvent({ ...spec, scope: FELLOWSHIP });
const ofGwen = membershipEntity(FELLOWSHIP, GWEN.publicKey);
const card = (visibility: string, fields: JsonObject) =>
  inFellowship({
    type: EVENT.profileSet,
    by: GWEN,
    entity: cardEntity(FELLOWSHIP, GWEN.publicKey),
    lamport: visibility === "circle" ? 4 : 5,
    visibility,
    fields: { fields },
  });

const charter = inFellowship({
  type: EVENT.charterSet,
  by: FENN,
  entity: entityId("a-charter"),
  lamport: 1,
  fields: { fields: { name: "Invented Fellowship", join: "open" } },
});
const roster = [
  inFellowship({
    type: EVENT.membershipJoined,
    by: GWEN,
    entity: ofGwen,
    lamport: 2,
    fields: { visor: "named" },
  }),
  card("circle", { name: "Gwen" }),
  card("role:marshal", { radius: "5" }),
];
/** Not part of a roster: no Marshal of another Circle is served it. */
const report = inFellowship({
  type: EVENT.reportSubmitted,
  by: GWEN,
  entity: entityId("a-report"),
  lamport: 6,
  visibility: "role:warden+participants",
  fields: reportFields("Invented need in the Fellowship"),
});
const fellowship = [
  makeEvent({
    type: EVENT.circleRecognized,
    by: ALDA,
    entity: entityId("a-recognition"),
    lamport: 4,
    scope: ORDER_SCOPE,
    auth: seneschal,
    fields: { circle: FENN.publicKey, kind: "fellowship" },
  }),
  charter,
  ...roster,
  report,
];
const agreed = inFellowship({
  type: EVENT.assistAgreed,
  by: FENN,
  entity: entityId("a-agreement"),
  lamport: 6,
  fields: { chapter: ROOT.publicKey },
});
const ended = inFellowship({
  type: EVENT.redacted,
  by: FENN,
  entity: entityId("a-end"),
  lamport: 7,
  fields: { target: agreed.id, reason: "ended" },
});

const summon = (label: string, who: KeyPair, call = PLAIN) =>
  dispatchStep(EVENT.summonsSent, entityId(`a-${label}`), {
    lamport: 8,
    fields: {
      ...summonsFields(call, who.publicKey),
      fellowship: FELLOWSHIP,
    },
  });

beforeEach(async () => {
  keep = await Keep.open(
    sqliteStorage(await openMemoryDriver()),
    ROOT.publicKey,
  );
  await found(keep);
  const setup = [
    ...dispatchRoles,
    ...callOf(PLAIN),
    ...callOf(SENSITIVE, { sensitive: "yes" }),
    ...fellowship,
  ];
  expect(await told(...setup)).toEqual(setup.map(() => "accepted"));
});

test("only a Steward's agreement lends the roster, and only to the Chapter's Marshals", async () => {
  expect(await keep.scopesFor(CATO.publicKey)).not.toContain(FELLOWSHIP);
  expect(await told(summon("early", GWEN))).toEqual(["not_summonable"]);
  const byMember = inFellowship(agreedSpec(GWEN));
  expect(await told(byMember, agreed)).toEqual(["unauthorized", "accepted"]);
  expect(await keep.scopesFor(CATO.publicKey)).toContain(FELLOWSHIP);
  expect(await keep.scopesFor(BRAN.publicKey)).not.toContain(FELLOWSHIP);
  expect(await allIds(keep, FELLOWSHIP, CATO.publicKey)).toEqual(
    [charter, ...roster, agreed].map((event) => event.id),
  );
});

function agreedSpec(by: KeyPair): Spec {
  return {
    type: EVENT.assistAgreed,
    by,
    entity: entityId("a-agreement-by-member"),
    lamport: 6,
    fields: { chapter: ROOT.publicKey },
  };
}

test("the Fellowship's member is summoned and answers in the Chapter's scope", async () => {
  const sent = summon("gwen", GWEN);
  expect(
    await told(
      agreed,
      sent,
      summon("stranger", HALE),
      summon("sensitive", GWEN, SENSITIVE),
    ),
  ).toEqual(["accepted", "accepted", "not_summonable", "not_summonable"]);
  expect(await keep.scopesFor(GWEN.publicKey)).toContain(CIRCLE);
  expect(await allIds(keep, CIRCLE, GWEN.publicKey)).toEqual([sent.id]);
  const accepted = dispatchStep(EVENT.summonsAccepted, sent.header.entity, {
    by: GWEN,
    lamport: 9,
  });
  const byStranger = dispatchStep(EVENT.summonsAccepted, sent.header.entity, {
    by: HALE,
    lamport: 9,
  });
  expect(await told(byStranger, accepted)).toEqual([
    "unauthorized",
    "accepted",
  ]);
  expect(await allIds(keep, CIRCLE, CATO.publicKey)).toContain(accepted.id);
});

test("ending the agreement stops the roster and the Summons", async () => {
  expect(await told(agreed, summon("before", GWEN), ended)).toEqual([
    "accepted",
    "accepted",
    "accepted",
  ]);
  // The scope stays listed, so the Marshal's device is served the end, though the
  // agreement's payload is erased (ADR-009).
  expect(await keep.scopesFor(CATO.publicKey)).toContain(FELLOWSHIP);
  expect(await allIds(keep, FELLOWSHIP, CATO.publicKey)).toEqual([
    agreed.id,
    ended.id,
  ]);
  expect(await told(summon("after", GWEN))).toEqual(["not_summonable"]);
});
