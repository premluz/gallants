// ADR-022, decisions 7 and 8, against any running Keep, so both storages are
// exercised: a Warden passes a Report from the test Chapter to a second one, the copy
// is admitted without a stamp only once the original stands transferred, and the
// reporter follows it there.
import assert from "node:assert/strict";
import {
  EVENT,
  type KeyPair,
  ORDER_SCOPE,
  parseEvent,
  type SignedEvent,
} from "@gallants/protocol";
import {
  ALDA,
  BRAN,
  CATO,
  DARA,
  EDDA,
  entityId,
  makeEvent,
  reportFields,
} from "@gallants/protocol/testing";
import { HttpTransport, type PushOutcome } from "@gallants/store";
import { STEP_VISIBILITY } from "./intake-scenario.ts";
import { CIRCLE, founding, roles, seneschal, warden } from "./scenario.ts";
import type { KeepEndpoint } from "./sync-scenarios.ts";

/** A second Chapter, founded with Edda's key; Cato reports from outside both. */
export const SECOND = `circle:${EDDA.publicKey}`;
const ORIGINAL = entityId("transfer-original");
const COPY = entityId("transfer-copy");
const FIELDS = reportFields("Invented request passed on");

export const secondRecognized = makeEvent({
  type: EVENT.circleRecognized,
  by: ALDA,
  entity: entityId("recognition-second"),
  lamport: 3,
  scope: ORDER_SCOPE,
  auth: seneschal,
  fields: { circle: EDDA.publicKey, kind: "chapter" },
});
/** Read by the second Chapter's members only: the reporter must not be served it. */
export const secondCharter = makeEvent({
  type: EVENT.charterSet,
  by: EDDA,
  entity: entityId("charter-second"),
  lamport: 1,
  scope: SECOND,
  fields: { fields: { name: "Second Mill", join: "invite" } },
});

const original = makeEvent({
  type: EVENT.reportSubmitted,
  by: DARA,
  entity: ORIGINAL,
  lamport: 3,
  visibility: STEP_VISIBILITY,
  fields: { ...FIELDS, reporter: CATO.publicKey },
});
const byBran = (type: string, lamport: number, fields = {}) =>
  makeEvent({
    type,
    by: BRAN,
    entity: ORIGINAL,
    lamport,
    auth: warden,
    visibility: STEP_VISIBILITY,
    fields,
  });
export const transferred = byBran(EVENT.reportTransferred, 5, {
  to: EDDA.publicKey,
  as: COPY,
});

/** The copy in the second Chapter, naming Cato as the reporter. */
export function copyBy(by: KeyPair, entity = COPY): SignedEvent {
  return makeEvent({
    type: EVENT.reportSubmitted,
    by,
    entity,
    lamport: 2,
    scope: SECOND,
    visibility: STEP_VISIBILITY,
    fields: {
      ...FIELDS,
      origin: `${CIRCLE}#${ORIGINAL}`,
      reporter: CATO.publicKey,
    },
  });
}

const withdrawnBy = (by: KeyPair) =>
  makeEvent({
    type: EVENT.reportWithdrawn,
    by,
    entity: COPY,
    lamport: 3,
    scope: SECOND,
    visibility: STEP_VISIBILITY,
  });

export const reasonOf = (outcome: PushOutcome | undefined) =>
  outcome !== undefined && "reason" in outcome
    ? outcome.reason
    : outcome?.status;

async function idsServed(keep: string, reader: KeyPair, scope: string) {
  const page = await new HttpTransport(keep, reader).pull(scope, null);
  return page.events.map((input) => parseEvent(input)?.id);
}

/** Works on an empty Keep and on one that already holds the founded test Circle. */
export async function transferScenario(keep: KeepEndpoint): Promise<object> {
  const as = (keys: KeyPair) => new HttpTransport(keep.url, keys);
  const pushOne = async (keys: KeyPair, event: SignedEvent) =>
    reasonOf((await as(keys).push([event]))[0]);
  const seed = [...founding, ...roles, secondRecognized, secondCharter];
  const seeded = await as(DARA).push([...seed, original]);
  assert.ok(seeded.every((outcome) => outcome.status !== "rejected"));
  assert.ok(!(await as(CATO).scopes()).includes(SECOND));

  const copy = copyBy(BRAN);
  const beforeTransfer = await pushOne(BRAN, copy);
  assert.equal(beforeTransfer, "stamp_required");
  const steps = [byBran(EVENT.reportReviewStarted, 4), transferred];
  assert.deepEqual((await as(BRAN).push(steps)).map(reasonOf), [
    "accepted",
    "accepted",
  ]);
  // Another author's copy, and a copy under another entity id, still pay.
  assert.equal(await pushOne(ALDA, copyBy(ALDA)), "stamp_required");
  const elsewhere = copyBy(BRAN, entityId("transfer-elsewhere"));
  assert.equal(await pushOne(BRAN, elsewhere), "stamp_required");
  assert.equal(await pushOne(BRAN, copy), "accepted");

  const scopes = await as(CATO).scopes();
  assert.ok(scopes.includes(SECOND) && scopes.includes(CIRCLE));
  assert.deepEqual(await idsServed(keep.url, CATO, SECOND), [copy.id]);
  assert.equal(await pushOne(DARA, withdrawnBy(DARA)), "unauthorized");
  const withdrawal = withdrawnBy(CATO);
  assert.equal(await pushOne(CATO, withdrawal), "accepted");
  const served = await idsServed(keep.url, CATO, SECOND);
  assert.deepEqual(served, [copy.id, withdrawal.id]);
  return { beforeTransfer, served: served.length };
}
