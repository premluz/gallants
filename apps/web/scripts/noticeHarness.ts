// What the TEST-024 run plays from outside the browser (ADR-029): a scripted Marshal
// summons the Gallant on the Keep, with a reply time chosen so a Summons is about to
// expire by both clocks, the device's and the Keep's. Everyone is invented.
import { EVENT, type Hex, type KeyPair } from "@gallants/protocol";
import { entityId, summonsFields } from "@gallants/protocol/testing";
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

/** The Marshal summons `gallant` to `call`, to answer by `replyBy`. */
export async function summonOnKeep(
  keep: string,
  marshal: Marshal,
  summons: { call: Hex; gallant: Hex; replyBy: number; label: string },
): Promise<void> {
  const top = topOf(await servedTo(keep, marshal.keys));
  const sent = signed(
    marshal.keys,
    {
      scope: SCOPE,
      entity: entityId(`notice-summons-${summons.label}`),
      visibility: SUMMONS_VISIBILITY,
    },
    { type: EVENT.summonsSent, lamport: top + 1, auth: marshal.grant },
    {
      ...summonsFields(summons.call, summons.gallant),
      reply_by: summons.replyBy,
    },
  );
  await push(keep, marshal.keys, [sent]);
}
