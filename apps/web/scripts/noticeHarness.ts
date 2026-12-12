// What the TEST-024 run plays from outside the browser (ADR-029): a scripted Marshal
// summons the Gallant on the Keep, with a reply time chosen so a Summons is about to
// expire by both clocks, the device's and the Keep's, and confirms or withdraws a
// Summons. Everyone is invented.
import {
  EVENT,
  type Hex,
  type JsonObject,
  type KeyPair,
  reduceEvents,
} from "@gallants/protocol";
import {
  briefFields,
  entityId,
  summonsFields,
} from "@gallants/protocol/testing";
import { ORDER_ROOT_KEY } from "../src/order.ts";
import { isGrantTo, topOf } from "./chronicleHarness.ts";
import { push, signed } from "./circleHarness.ts";
import { scriptedMember, servedTo } from "./dispatchHarness.ts";
import { grantWithStatus } from "./intakeHarness.ts";
import { SCOPE, wardenReads } from "./reportHarness.ts";

const SUMMONS_VISIBILITY = "role:marshal+participants";
export type Marshal = { keys: KeyPair; grant: Hex };

/** A member with no browser who holds the Marshal's role. */
export async function scriptedMarshal(
  keep: string,
  name: string,
): Promise<Marshal> {
  const keys = await scriptedMember(keep, name);
  await grantWithStatus(keep, keys.publicKey, "marshal");
  const grant = (await wardenReads(keep)).find(
    isGrantTo(keys.publicKey, "marshal"),
  );
  if (grant === undefined)
    throw new Error("the Marshal's grant is not on the Keep");
  return { keys, grant: grant.id };
}

const summonsEntity = (label: string) => entityId(`notice-summons-${label}`);

/** One step the Marshal signs on the Summons with this label. */
async function marshalSigns(
  keep: string,
  marshal: Marshal,
  label: string,
  step: { type: string; payload: JsonObject },
): Promise<void> {
  const top = topOf(await servedTo(keep, marshal.keys));
  const where = {
    scope: SCOPE,
    entity: summonsEntity(label),
    visibility: SUMMONS_VISIBILITY,
  };
  const what = { type: step.type, lamport: top + 1, auth: marshal.grant };
  await push(keep, marshal.keys, [
    signed(marshal.keys, where, what, step.payload),
  ]);
}

/** The Marshal summons `gallant` to `call`, to answer by `replyBy`. */
export function summonOnKeep(
  keep: string,
  marshal: Marshal,
  summons: { call: Hex; gallant: Hex; replyBy: number; label: string },
): Promise<void> {
  return marshalSigns(keep, marshal, summons.label, {
    type: EVENT.summonsSent,
    payload: {
      ...summonsFields(summons.call, summons.gallant),
      reply_by: summons.replyBy,
    },
  });
}

/** The Marshal confirms an accepted Summons with an invented brief. */
export const confirmOnKeep = (keep: string, marshal: Marshal, label: string) =>
  marshalSigns(keep, marshal, label, {
    type: EVENT.summonsConfirmed,
    payload: briefFields(),
  });

/** The Marshal withdraws the Summons, which releases its Gallant. */
export const withdrawOnKeep = (keep: string, marshal: Marshal, label: string) =>
  marshalSigns(keep, marshal, label, {
    type: EVENT.summonsWithdrawn,
    payload: {},
  });

/** The state of the Summons with this label, as the Marshal is served it. */
export async function summonsStatus(
  keep: string,
  marshal: Marshal,
  label: string,
): Promise<string | null> {
  const state = reduceEvents(
    await servedTo(keep, marshal.keys),
    ORDER_ROOT_KEY,
  );
  return state.summonses[summonsEntity(label)]?.status ?? null;
}
