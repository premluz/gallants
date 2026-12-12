import { ALDA, BRAN, CATO, DARA, EDDA } from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import type {
  CircleView,
  GrantView,
  MemberView,
} from "../store/circleMessages.ts";
import {
  actionsFor,
  adminActionsFor,
  revocable,
  roleHolders,
} from "./circlePermissions.ts";

const ROOTLESS = "f".repeat(64);
const id = (n: number) => n.toString(16).padStart(64, "0");
const entity = (n: number) => n.toString(16).padStart(32, "0");

function grant(
  n: number,
  grantee: string,
  role: GrantView["role"],
  isHeld = true,
) {
  return { id: id(n), entity: entity(n), grantee, role, isHeld };
}

function member(persona: string, extra: Partial<MemberView> = {}): MemberView {
  return { persona, status: "member", visor: "named", vouchers: [], ...extra };
}

const view: CircleView = {
  scope: `circle:${ROOTLESS}`,
  foundingKey: ROOTLESS,
  kind: "chapter",
  charter: { name: "Chapter of Larkmere" },
  members: [],
  reports: [],
  calls: [],
  summonses: [],
  assists: [],
  lent: [],
  records: [],
  roster: [],
  confirmations: [],
  grants: [
    grant(1, ALDA.publicKey, "steward"),
    grant(2, ALDA.publicKey, "gallant"),
    grant(3, CATO.publicKey, "gallant"),
    grant(4, EDDA.publicKey, "marshal", false),
  ],
};

test("a Steward admits a request, vouches once, and confirms after two vouches", () => {
  const me = ALDA.publicKey;
  expect(
    actionsFor(view, me, member(BRAN.publicKey, { status: "requested" })),
  ).toEqual(["admit"]);
  expect(actionsFor(view, me, member(BRAN.publicKey))).toEqual(["vouch"]);
  const vouched = member(BRAN.publicKey, {
    vouchers: [ALDA.publicKey, CATO.publicKey],
  });
  expect(actionsFor(view, me, vouched)).toEqual(["accolade"]);
});

test("Marshal is offered only for a named Gallant; others see no Steward actions", () => {
  const withBran = {
    ...view,
    grants: [...view.grants, grant(5, BRAN.publicKey, "gallant")],
  };
  expect(actionsFor(withBran, ALDA.publicKey, member(BRAN.publicKey))).toEqual([
    "marshal",
  ]);
  expect(
    actionsFor(
      withBran,
      ALDA.publicKey,
      member(BRAN.publicKey, { visor: "masked" }),
    ),
  ).toEqual([]);
  // Cato is a Gallant without a Steward's grant: they may vouch, nothing more.
  expect(actionsFor(view, CATO.publicKey, member(DARA.publicKey))).toEqual([
    "vouch",
  ]);
  expect(
    actionsFor(
      view,
      CATO.publicKey,
      member(DARA.publicKey, { status: "requested" }),
    ),
  ).toEqual([]);
  expect(revocable(view, CATO.publicKey)).toEqual([]);
});

test("role holders are the grants that work now; a Steward may revoke a Marshal", () => {
  expect(roleHolders(view).map((g) => g.role)).toEqual([
    "steward",
    "gallant",
    "gallant",
  ]);
  expect(revocable(view, ALDA.publicKey).map((g) => g.role)).toEqual([
    "marshal",
  ]);
});

test("a Steward declines a request, grants roles to Gallants and removes others", () => {
  const me = ALDA.publicKey;
  const requested = member(BRAN.publicKey, { status: "requested" });
  expect(adminActionsFor(view, me, requested)).toEqual(["decline"]);
  expect(adminActionsFor(view, me, member(CATO.publicKey))).toEqual([
    "warden",
    "herald",
    "steward",
    "remove",
  ]);
  const masked = member(CATO.publicKey, { visor: "masked" });
  expect(adminActionsFor(view, me, masked)).toEqual([
    "warden",
    "herald",
    "remove",
  ]);
  expect(adminActionsFor(view, me, member(BRAN.publicKey))).toEqual(["remove"]);
  expect(adminActionsFor(view, me, member(me))).toEqual([]);
  expect(adminActionsFor(view, CATO.publicKey, member(BRAN.publicKey))).toEqual(
    [],
  );
});
