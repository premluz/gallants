// A second Circle for the TEST-024 run (ADR-029): a Fellowship that admits on request,
// where Bran, made its Steward, admits the Gallant who asked. All invented.
import {
  EVENT,
  generateRootSecret,
  type Hex,
  type JsonObject,
  type KeyPair,
  membershipEntity,
} from "@gallants/protocol";
import { BRAN, entityId } from "@gallants/protocol/testing";
import { circleCode, foundingKeyPair } from "../src/circles/circleEvents.ts";
import { topOf } from "./chronicleHarness.ts";
import { push, recognize, signed } from "./circleHarness.ts";
import { readsOf } from "./reportHarness.ts";

const CIRCLE = "circle";
type Step = { type: string; payload: JsonObject };

export const FELLOWSHIP = {
  name: "Fellowship of Lantern Row",
  join: "request",
};
export type Fellowship = { code: string; scope: string; steward: Hex };

/**
 * A recognized Fellowship that admits on request. Its founding key reads nothing, as
 * it is no member, so it admits Bran and makes him the Steward who admits the others.
 */
export async function fellowshipOnKeep(keep: string): Promise<Fellowship> {
  const founder = foundingKeyPair(generateRootSecret());
  const code = circleCode("fellowship", founder.publicKey);
  const scope = await recognize(keep, code);
  const bran = membershipEntity(scope, BRAN.publicKey);
  const event = (by: KeyPair, entity: Hex, step: Step, lamport: number) =>
    signed(
      by,
      { scope, entity, visibility: CIRCLE },
      { type: step.type, lamport, auth: null },
      step.payload,
    );
  const charter = { type: EVENT.charterSet, payload: { fields: FELLOWSHIP } };
  const asked = { type: EVENT.membershipJoined, payload: { visor: "named" } };
  const member = { member: BRAN.publicKey };
  const steward = event(
    founder,
    entityId("notice-fellowship-steward"),
    {
      type: EVENT.roleGranted,
      payload: { grantee: BRAN.publicKey, role: "steward" },
    },
    4,
  );
  await push(keep, founder, [
    event(founder, entityId("notice-fellowship-charter"), charter, 1),
  ]);
  await push(keep, BRAN, [event(BRAN, bran, asked, 2)]);
  await push(keep, founder, [
    event(
      founder,
      bran,
      { type: EVENT.membershipAdmitted, payload: member },
      3,
    ),
    steward,
  ]);
  return { code, scope, steward: steward.id };
}

/** Whether the Keep holds this member's request to join the Fellowship. */
export async function hasAsked(
  keep: string,
  { scope }: Fellowship,
  member: Hex,
): Promise<boolean> {
  return (await readsOf(keep, BRAN, scope)).some(
    (event) =>
      event.header.type === EVENT.membershipJoined &&
      event.header.author === member,
  );
}

/** Bran, the Fellowship's Steward, admits the member who asked. */
export async function admitOnKeep(
  keep: string,
  { scope, steward }: Fellowship,
  member: Hex,
): Promise<void> {
  const where = {
    scope,
    entity: membershipEntity(scope, member),
    visibility: CIRCLE,
  };
  const top = topOf(await readsOf(keep, BRAN, scope));
  const what = {
    type: EVENT.membershipAdmitted,
    lamport: top + 1,
    auth: steward,
  };
  await push(keep, BRAN, [signed(BRAN, where, what, { member })]);
}
