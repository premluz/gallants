// The dispatch cells of TEST-020 (ADR-023, decision 8): who may send a Summons, and
// who may be named by one. Both need Calls the Keep holds, opened by the matrix's
// Warden before any cell runs.
import {
  type Action,
  EVENT,
  type Role,
  type SignedEvent,
} from "@gallants/protocol";
import {
  DARA,
  entityId,
  makeEvent,
  summonsFields,
} from "@gallants/protocol/testing";
import { callBy } from "./calls.ts";
import { type Cell, cited, HOLDERS, type Holder, label } from "./matrix.ts";

const CALL_LAMPORT = 4;
const SUMMONS_LAMPORT = 11;
const PLAIN = entityId("matrix-call");
const SENSITIVE = entityId("matrix-call-sensitive");

function holding(role: Role): Holder {
  const holder = HOLDERS.find((h) => h.role === role);
  if (holder === undefined) throw new Error(`the matrix has no ${role}`);
  return holder;
}

/** One plain and one sensitive Call, on top of `matrixSetup`. */
export function dispatchSetup(): SignedEvent[] {
  const { keys, circleGrant: grant } = holding("warden");
  return [
    ...callBy({ keys, grant }, PLAIN, {}, CALL_LAMPORT),
    ...callBy({ keys, grant }, SENSITIVE, { sensitive: "yes" }, CALL_LAMPORT),
  ];
}

export const DISPATCH_CELLS: Partial<Record<Action, Cell>> = {
  dispatch_calls: (h) => [
    cited(h, EVENT.summonsSent, summonsFields(PLAIN, DARA.publicKey)),
  ],
};

/** The Marshal's Summons naming `h`: the cell is who is named, not who sends. */
export function summonsTo(h: Holder, isSensitive: boolean): SignedEvent {
  const call = isSensitive ? SENSITIVE : PLAIN;
  const marshal = holding("marshal");
  return makeEvent({
    type: EVENT.summonsSent,
    by: marshal.keys,
    entity: entityId(label(h, call)),
    lamport: SUMMONS_LAMPORT,
    auth: marshal.circleGrant,
    fields: summonsFields(call, h.keys.publicKey),
  });
}
