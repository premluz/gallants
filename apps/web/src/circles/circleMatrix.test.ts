// TEST-020 on the client: what the Circle page offers follows SPEC-013's own table
// (REQ-120), cell by cell, so the page never offers what the Keep refuses.
import { specAllowance, specMatrix } from "@gallants/keep/spec-matrix";
import { ROLES } from "@gallants/protocol";
import { ALDA } from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import type { CircleView } from "../store/circleMessages.ts";
import { can } from "./circlePermissions.ts";

const FOUNDING = "f".repeat(64);
const SPEC = specMatrix();

const viewHeldBy = (role: (typeof ROLES)[number]): CircleView => ({
  scope: `circle:${FOUNDING}`,
  foundingKey: FOUNDING,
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
    {
      id: "1".padStart(64, "0"),
      entity: "1".padStart(32, "0"),
      grantee: ALDA.publicKey,
      role,
      isHeld: true,
    },
  ],
});

const cells = [...SPEC.keys()].flatMap((action) =>
  ROLES.map((role) => ({ action, role })),
);

test.each(cells)(
  "the page offers $action to $role as the spec says",
  ({ action, role }) => {
    const isOffered = can(viewHeldBy(role), ALDA.publicKey, action);
    expect(isOffered).toBe(specAllowance(SPEC, action, role) === "yes");
  },
);
