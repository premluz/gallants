// A recognized Chapter with a Warden, as a Keep holds it before a Visitor reports.
import { EVENT, ORDER_SCOPE, type SignedEvent } from "@gallants/protocol";
import {
  ALDA,
  BRAN,
  entityId,
  makeEvent,
  qualified,
  ROOT,
} from "@gallants/protocol/testing";

/** The cell the Chapter's Charter covers. */
export const CELL = "gcwf5";

export const seneschal = makeEvent({
  type: EVENT.roleGranted,
  by: ROOT,
  entity: entityId("seneschal"),
  lamport: 1,
  scope: ORDER_SCOPE,
  fields: { grantee: ALDA.publicKey, role: "seneschal" },
});
export const warden = makeEvent({
  type: EVENT.roleGranted,
  by: ROOT,
  entity: entityId("warden"),
  lamport: 1,
  fields: { grantee: BRAN.publicKey, role: "warden" },
});
/** A recognized Chapter covering the cell, with Bran as its Warden. */
export const SEED: SignedEvent[] = [
  seneschal,
  makeEvent({
    type: EVENT.circleRecognized,
    by: ALDA,
    entity: entityId("recognition"),
    lamport: 2,
    scope: ORDER_SCOPE,
    auth: seneschal,
    fields: { circle: ROOT.publicKey, kind: "chapter" },
  }),
  makeEvent({
    type: EVENT.charterSet,
    by: ROOT,
    entity: entityId("charter"),
    lamport: 1,
    fields: {
      fields: { name: "Larkmere", join: "open", area: CELL, emergency: "112" },
    },
  }),
  ...qualified(BRAN),
  warden,
];
