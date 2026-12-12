// ADR-028, decision 11: a bulk invite admits up to its `uses` joins, in event order.
import { expect, test } from "vitest";
import { reduceEvents } from "../reduce.ts";
import { grantRole, joinAs } from "../testing/circleEvents.ts";
import {
  ALDA,
  BRAN,
  CATO,
  DARA,
  namedMember,
  ROOT,
} from "../testing/fixtures.ts";
import {
  INVITE_VALIDITY_MS,
  parseInvite,
  signInvite,
  usesOf,
} from "./invite.ts";

const steward = grantRole(ROOT, ALDA, "steward", 1);
const terms = {
  circle: ROOT.publicKey,
  grant: steward.id,
  lamport: 1,
  expires: INVITE_VALIDITY_MS,
  nonce: "ef".repeat(16),
};

test("an invite with uses admits that many joins; later ones wait", () => {
  const invite = signInvite({ ...terms, uses: 2 }, ALDA.secretKey);
  const joins = [BRAN, CATO, DARA].map((person, at) =>
    joinAs(person, "named", 2 + at, { invite: { ...invite } }),
  );
  const { memberships } = reduceEvents(
    [namedMember(ALDA), steward, ...joins],
    ROOT.publicKey,
  );
  expect(
    [BRAN, CATO, DARA].map((p) => memberships[p.publicKey]?.status),
  ).toEqual(["member", "member", "requested"]);
});

test("uses is signed when present; an invite without it still verifies and admits once", () => {
  const bulk = signInvite({ ...terms, uses: 3 }, ALDA.secretKey);
  expect(usesOf(bulk)).toBe(3);
  expect(parseInvite({ ...bulk, uses: 4 })).toBeNull();
  expect(parseInvite({ ...bulk, uses: 501 })).toBeNull();
  const plain = signInvite(terms, ALDA.secretKey);
  const parsed = parseInvite({ ...plain });
  expect(parsed).not.toBeNull();
  if (parsed !== null) expect(usesOf(parsed)).toBe(1);
});
