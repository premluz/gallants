// ADR-023, decision 15: a Fellowship's Steward agrees to assist a Chapter, and a
// Marshal summons the Fellowship's member in the Chapter's own scope.
import { expect, test } from "vitest";
import { derivePersonaKeys, generateRootSecret } from "../crypto.ts";
import { reduceEvents } from "../reduce.ts";
import { EVENT } from "../schemas.ts";
import {
  dispatchFounding,
  onSummons,
  openCall,
} from "../testing/dispatchEvents.ts";
import {
  ALDA,
  briefFields,
  DARA,
  entityId,
  makeEvent,
  ROOT,
  summonsFields,
} from "../testing/fixtures.ts";
import { isAssisting } from "./assists.ts";

const CHAPTER = DARA.publicKey;
const FELLOW = derivePersonaKeys(generateRootSecret()).named;
const FELLOWSHIP = `circle:${ALDA.publicKey}`;
const CALL = entityId("a-call");

const agree = (by: typeof ROOT, chapter = CHAPTER) =>
  makeEvent({
    type: EVENT.assistAgreed,
    by,
    entity: entityId(`assist-${by.publicKey}-${chapter}`),
    lamport: 2,
    fields: { chapter },
  });

test("a Steward's agreement stands until that Steward redacts it", () => {
  const agreed = agree(ROOT);
  const byMember = agree(ALDA);
  const toItself = agree(ROOT, ROOT.publicKey);
  const stands = reduceEvents(
    [...dispatchFounding, agreed, byMember, toItself],
    ROOT.publicKey,
  );
  expect(stands.assists).toEqual({
    [CHAPTER]: [{ event: agreed.id, by: ROOT.publicKey }],
  });
  expect(isAssisting(stands, CHAPTER)).toBe(true);
  expect(stands.skipped).toMatchObject({
    [byMember.id]: "unauthorized",
    [toItself.id]: "self_assist",
  });
  const end = (by: typeof ROOT) =>
    makeEvent({
      type: EVENT.redacted,
      by,
      entity: entityId(`end-${by.publicKey}`),
      lamport: 3,
      fields: { target: agreed.id, reason: "ended" },
    });
  const log = [...dispatchFounding, agreed];
  const ended = reduceEvents([...log, end(ROOT)], ROOT.publicKey);
  expect(isAssisting(ended, CHAPTER)).toBe(false);
  const byAnother = reduceEvents([...log, end(ALDA)], ROOT.publicKey);
  expect(isAssisting(byAnother, CHAPTER)).toBe(true);
});

const summonFellow = (label: string, call = CALL, fellowship = FELLOWSHIP) =>
  onSummons(entityId(label), {
    type: EVENT.summonsSent,
    lamport: 6,
    fields: { ...summonsFields(call, FELLOW.publicKey), fellowship },
  });

test("a Fellowship's member is summoned on the word of whoever holds its log", () => {
  const sensitive = entityId("a-sensitive");
  const calls = [
    ...openCall(CALL),
    ...openCall(sensitive, { sensitive: "yes" }),
  ];
  const named = summonFellow("a-one");
  const toSensitive = summonFellow("a-two", sensitive);
  const noCircle = summonFellow("a-three", CALL, "order");
  const unnamed = onSummons(entityId("a-four"), {
    type: EVENT.summonsSent,
    lamport: 6,
    fields: summonsFields(CALL, FELLOW.publicKey),
  });
  const events = [
    ...dispatchFounding,
    ...calls,
    named,
    toSensitive,
    noCircle,
    unnamed,
  ];
  // A device holds no Fellowship's log: it takes what the Keep admitted.
  const onDevice = reduceEvents(events, ROOT.publicKey);
  expect(onDevice.summonses[named.header.entity]).toMatchObject({
    status: "sent",
    subject: FELLOW.publicKey,
    fellowship: FELLOWSHIP,
  });
  expect(onDevice.skipped).toMatchObject({
    [toSensitive.id]: "not_summonable",
    [noCircle.id]: "not_summonable",
    [unnamed.id]: "not_summonable",
  });
  const asked: string[] = [];
  const fellows = (fellowship: string, gallant: string) => {
    asked.push(`${fellowship}|${gallant}`);
    return false;
  };
  const onKeep = reduceEvents(events, ROOT.publicKey, fellows);
  expect(onKeep.skipped[named.id]).toBe("not_summonable");
  expect(asked).toEqual([`${FELLOWSHIP}|${FELLOW.publicKey}`]);
  const standing = reduceEvents(events, ROOT.publicKey, () => true);
  expect(standing.skipped[named.id]).toBeUndefined();
});

test("the summoned member of a Fellowship answers in the Chapter's scope", () => {
  const sent = summonFellow("a-five");
  const accepted = onSummons(sent.header.entity, {
    type: EVENT.summonsAccepted,
    lamport: 7,
    by: FELLOW,
  });
  const state = reduceEvents(
    [...dispatchFounding, ...openCall(CALL), sent, accepted],
    ROOT.publicKey,
  );
  expect(state.summonses[sent.header.entity]?.status).toBe("accepted");
});

test("without the Chapter's grants a Fellowship's member takes the Marshal's steps as served", () => {
  const sent = summonFellow("a-six");
  const confirmed = onSummons(sent.header.entity, {
    type: EVENT.summonsConfirmed,
    lamport: 8,
    fields: briefFields(),
  });
  const accepted = onSummons(sent.header.entity, {
    type: EVENT.summonsAccepted,
    lamport: 7,
    by: FELLOW,
  });
  // All the Keep serves the summoned member of the Chapter's scope.
  const served = reduceEvents([sent, accepted, confirmed], ROOT.publicKey);
  expect(served.summonses[sent.header.entity]?.status).toBe("confirmed");
  expect(served.skipped).toEqual({});
  // A Summons naming no Fellowship is never taken on trust.
  const plain = onSummons(entityId("a-seven"), {
    type: EVENT.summonsSent,
    lamport: 6,
    fields: summonsFields(CALL, FELLOW.publicKey),
  });
  expect(reduceEvents([plain], ROOT.publicKey).skipped[plain.id]).toBe(
    "unauthorized",
  );
  // A reader who holds the grants checks them: Alda is no Marshal.
  const forged = onSummons(entityId("a-eight"), {
    type: EVENT.summonsSent,
    lamport: 6,
    by: ALDA,
    fields: {
      ...summonsFields(CALL, FELLOW.publicKey),
      fellowship: FELLOWSHIP,
    },
  });
  const checked = reduceEvents([...dispatchFounding, forged], ROOT.publicKey);
  expect(checked.skipped[forged.id]).toBe("unauthorized");
});
