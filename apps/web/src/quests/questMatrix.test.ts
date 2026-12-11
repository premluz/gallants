// TEST-020 on the client for the Quest cells (ADR-026, decisions 2 and 6): what the
// Quests screen offers each role follows SPEC-013's table, as the Keep's matrix does.
// The Visitor and the Seneschal join no Circle, so they are offered nothing.
import { specAllowance, specMatrix } from "@gallants/keep/spec-matrix";
import { ROLES, type Role } from "@gallants/protocol";
import { expect, test } from "vitest";
import { member, registered } from "../dispatch/testing/relay.ts";
import type { QuestsView } from "../store/questMessages.ts";

const SPEC = specMatrix();
const NOT_MEMBERS: readonly Role[] = ["visitor", "seneschal"];

async function viewOf(role: Role): Promise<QuestsView> {
  const alias = `Holder ${role}`;
  const device = NOT_MEMBERS.includes(role)
    ? await registered(alias)
    : await member(alias, [role]);
  return device.quests.view();
}

const offered = {
  propose_quest: (view: QuestsView) => view.scopes.some((s) => s.mayPropose),
  join_quests: (view: QuestsView) => view.scopes.some((s) => s.mayJoin),
} as const;

test.each(ROLES)(
  "the Quests screen offers a %s the Quest cells as the spec says",
  async (role) => {
    const view = await viewOf(role);
    for (const action of ["propose_quest", "join_quests"] as const) {
      const isAllowed = specAllowance(SPEC, action, role) === "yes";
      expect({ action, offered: offered[action](view) }).toEqual({
        action,
        offered: isAllowed,
      });
    }
  },
);
