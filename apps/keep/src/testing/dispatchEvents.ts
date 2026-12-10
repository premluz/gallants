// The test Circle ready for dispatch (ADR-023): Bran its Warden, Cato its Marshal,
// Alda a named Gallant, Dara a Squire, Edda a masked Gallant. All invented.
import {
  cardEntity,
  EVENT,
  type JsonObject,
  type KeyPair,
  membershipEntity,
  type SignedEvent,
} from "@gallants/protocol";
import {
  ALDA,
  admitted,
  BRAN,
  CATO,
  EDDA,
  entityId,
  foundingGallant,
  makeEvent,
  qualified,
  ROOT,
  summonsFields,
} from "@gallants/protocol/testing";
import { callBy } from "./calls.ts";
import { CIRCLE, roles, warden } from "./scenario.ts";

const SUMMONS_VISIBILITY = "role:marshal+participants";
const JOIN_LAMPORT = 3;
const CARD_LAMPORT = 4;
// After the Call, which takes four lamports from the join's.
const SUMMONS_LAMPORT = 8;
const DEED_LAMPORT = 14;

export const marshal = makeEvent({
  type: EVENT.roleGranted,
  by: ROOT,
  entity: entityId("grant-marshal-cato"),
  lamport: 1,
  fields: { grantee: CATO.publicKey, role: "marshal" },
});

/** On top of `founding`: the role holders joined before the open door, so admitted. */
export const dispatchRoles: readonly SignedEvent[] = [
  ...roles,
  ...qualified(CATO),
  marshal,
  ...[ALDA, BRAN, CATO].map((person) => admitted(person)),
  makeEvent({
    type: EVENT.membershipJoined,
    by: EDDA,
    entity: membershipEntity(CIRCLE, EDDA.publicKey),
    lamport: JOIN_LAMPORT,
    fields: { visor: "masked" },
  }),
  foundingGallant(EDDA),
];

/** A Call opened by Bran at lamports 3 to 6. */
export const callOf = (call: string, fields: JsonObject = {}) =>
  callBy({ keys: BRAN, grant: warden }, call, fields, JOIN_LAMPORT);

type Step = { by?: KeyPair; lamport: number; fields?: JsonObject };

/** A step on a Summons or a Call; Cato's as Marshal unless `by` names another. */
export function dispatchStep(
  type: string,
  entity: string,
  step: Step,
): SignedEvent {
  const by = step.by ?? CATO;
  const auth = by === CATO ? marshal : by === BRAN ? warden : null;
  return makeEvent({
    type,
    by,
    entity,
    lamport: step.lamport,
    visibility: SUMMONS_VISIBILITY,
    fields: step.fields ?? {},
    ...(auth === null ? {} : { auth }),
  });
}

export function summon(
  summons: string,
  call: string,
  gallant: KeyPair,
  by: KeyPair = CATO,
): SignedEvent {
  return dispatchStep(EVENT.summonsSent, summons, {
    by,
    lamport: SUMMONS_LAMPORT,
    fields: summonsFields(call, gallant.publicKey),
  });
}

export function deedFor(
  summons: string,
  gallant: KeyPair,
  by: KeyPair = CATO,
): SignedEvent {
  const auth = by === CATO ? marshal : warden;
  return makeEvent({
    type: EVENT.deedRecorded,
    by,
    entity: entityId(`deed-${summons}-${by.publicKey}`),
    lamport: DEED_LAMPORT,
    auth,
    fields: { summons, gallant: gallant.publicKey },
  });
}

export function card(
  by: KeyPair,
  fields: Record<string, string>,
  visibility = "circle",
): SignedEvent {
  return makeEvent({
    type: EVENT.profileSet,
    by,
    entity: cardEntity(CIRCLE, by.publicKey),
    lamport: CARD_LAMPORT,
    visibility,
    fields: { fields },
  });
}
