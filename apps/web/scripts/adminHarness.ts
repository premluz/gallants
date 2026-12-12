// What the administration evidence run (TEST-021) plays and reads from outside the
// browser: the Order's founding key makes a browser's persona a Seneschal, and the
// Keep is read back for what the consoles signed. Everyone here is invented.
import {
  EVENT,
  generateRootSecret,
  type Hex,
  membershipEntity,
  ORDER_SCOPE,
  reduceEvents,
} from "@gallants/protocol";
import { ALDA, entityId, ROOT } from "@gallants/protocol/testing";
import { circleCode, foundingKeyPair } from "../src/circles/circleEvents.ts";
import { ORDER_ROOT_KEY } from "../src/order.ts";
import { push, signed } from "./circleHarness.ts";
import { readsOf, SCOPE, wardenReads } from "./reportHarness.ts";

// Above the seed's and the recognitions' clocks; a grant needs no other order.
const SENESCHAL_LAMPORT = 50;

/** The founding key grants `member` the Seneschal role in the Order. */
export async function makeSeneschal(keep: string, member: Hex): Promise<void> {
  const grant = signed(
    ROOT,
    {
      scope: ORDER_SCOPE,
      entity: entityId(`seneschal-${member}`),
      visibility: "order",
    },
    { type: EVENT.roleGranted, lamport: SENESCHAL_LAMPORT, auth: null },
    { grantee: member, role: "seneschal" },
  );
  await push(keep, ROOT, [grant]);
}

/** A recognition code for a Circle nobody has founded on this Keep yet. */
export function freshCode(): { code: string; scope: string } {
  const { publicKey } = foundingKeyPair(generateRootSecret());
  return {
    code: circleCode("fellowship", publicKey),
    scope: `circle:${publicKey}`,
  };
}

/** Whether the Keep holds the Order events the console signed. */
export async function orderOnKeep(keep: string, scope: string, skill: string) {
  const { circles, skills } = reduceEvents(
    await readsOf(keep, ALDA, ORDER_SCOPE),
    ORDER_ROOT_KEY,
  );
  const key = scope.slice("circle:".length);
  return {
    recognized: circles[key]?.kind ?? null,
    skill: skills[skill]?.fields ?? null,
  };
}

/** The Chapter's Charter field and members' standing as its Warden is served them. */
export async function chapterOnKeep(keep: string, members: readonly Hex[]) {
  const events = await wardenReads(keep);
  const { charter, memberships } = reduceEvents(events, ORDER_ROOT_KEY);
  const removed = (member: Hex) =>
    events.some(
      (event) =>
        event.header.type === EVENT.membershipRemoved &&
        event.header.entity === membershipEntity(SCOPE, member),
    );
  return {
    rules: charter.rules ?? null,
    statuses: members.map((member) => memberships[member]?.status ?? null),
    removed: members.map(removed),
  };
}
