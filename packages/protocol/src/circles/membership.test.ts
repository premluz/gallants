import { expect, test } from "vitest";
import { reduceEvents } from "../reduce.ts";
import { EVENT } from "../schemas.ts";
import {
  charter,
  grantRole,
  joinAs,
  leave,
  revoke,
  stewardStep,
} from "../testing/circleEvents.ts";
import {
  ALDA,
  BRAN,
  CATO,
  DARA,
  EDDA,
  namedMember,
  ROOT,
} from "../testing/fixtures.ts";
import { INVITE_VALIDITY_MS, parseInvite, signInvite } from "./invite.ts";

const reduce = (events: Parameters<typeof reduceEvents>[0]) =>
  reduceEvents(events, ROOT.publicKey);
const steward = grantRole(ROOT, ALDA, "steward", 1);
const stewardReady = [namedMember(ALDA), steward];
const NONCE = "ab".repeat(16);

function invite(overrides: { expires?: number; nonce?: string } = {}) {
  return signInvite(
    {
      circle: ROOT.publicKey,
      grant: steward.id,
      lamport: 1,
      expires: overrides.expires ?? INVITE_VALIDITY_MS,
      nonce: overrides.nonce ?? NONCE,
    },
    ALDA.secretKey,
  );
}

test("an open Circle makes a joiner a member; one by request waits for a Steward", () => {
  const open = reduce([
    charter(ROOT, { join: "open" }, 1),
    joinAs(BRAN, "masked", 2),
  ]);
  expect(open.memberships[BRAN.publicKey]).toMatchObject({
    status: "member",
    visor: "masked",
  });

  const asked = joinAs(CATO, "named", 2);
  const notSteward = stewardStep(
    EVENT.membershipAdmitted,
    DARA,
    CATO,
    3,
    steward,
  );
  const admitted = stewardStep(
    EVENT.membershipAdmitted,
    ALDA,
    CATO,
    3,
    steward,
  );
  const waiting = reduce([...stewardReady, asked, notSteward]);
  expect(waiting.memberships[CATO.publicKey]?.status).toBe("requested");
  expect(waiting.skipped[notSteward.id]).toBe("unauthorized");
  expect(
    reduce([...stewardReady, asked, admitted]).memberships[CATO.publicKey],
  ).toMatchObject({ status: "member", visor: "named" });
});

test("leaving and removal end a membership, and a later join starts again", () => {
  const joined = joinAs(BRAN, "named", 2);
  const left = reduce([...stewardReady, joined, leave(BRAN, 3)]);
  expect(left.memberships[BRAN.publicKey]?.status).toBe("gone");

  const removed = stewardStep(EVENT.membershipRemoved, ALDA, BRAN, 3, steward);
  const again = joinAs(BRAN, "masked", 4);
  const state = reduce([...stewardReady, joined, removed, again]);
  expect(state.memberships[BRAN.publicKey]).toMatchObject({
    status: "requested",
    visor: "masked",
  });
});

test("an invite admits once, before it expires, while its Steward holds the grant", () => {
  const first = joinAs(BRAN, "named", 2, { invite: { ...invite() } });
  const second = joinAs(CATO, "named", 2, { invite: { ...invite() } });
  const used = reduce([...stewardReady, first, second]).memberships;
  const admittedOnce = [used[BRAN.publicKey], used[CATO.publicKey]].map(
    (m) => m?.status,
  );
  expect(admittedOnce.sort()).toEqual(["member", "requested"]);

  const late = joinAs(DARA, "named", 2, {
    invite: { ...invite({ expires: 0, nonce: "cd".repeat(16) }) },
  });
  expect(
    reduce([...stewardReady, late]).memberships[DARA.publicKey]?.status,
  ).toBe("requested");

  const afterRevocation = joinAs(EDDA, "named", 3, { invite: { ...invite() } });
  const state = reduce([
    ...stewardReady,
    revoke(ROOT, steward, 2),
    afterRevocation,
  ]);
  expect(state.memberships[EDDA.publicKey]?.status).toBe("requested");
});

test("an invite with a changed field no longer verifies", () => {
  const signed = invite();
  expect(parseInvite(signed)).toEqual(signed);
  expect(parseInvite({ ...signed, expires: signed.expires + 1 })).toBeNull();
  expect(parseInvite({ ...signed, key: BRAN.publicKey })).toBeNull();
});
