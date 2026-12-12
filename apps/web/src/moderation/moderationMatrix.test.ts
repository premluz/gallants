// TEST-020 on the client for the handle_flags cell (ADR-028, decisions 2 to 4): what the
// moderation screen offers each role follows SPEC-013's table, as the Keep's matrix
// does. The Visitor and the Seneschal join no Circle, so they are offered nothing.
import { specAllowance, specMatrix } from "@gallants/keep/spec-matrix";
import { ROLES, type Role } from "@gallants/protocol";
import { expect, test } from "vitest";
import { member, registered } from "../dispatch/testing/relay.ts";

const SPEC = specMatrix();
const NOT_MEMBERS: readonly Role[] = ["visitor", "seneschal"];

test.each(ROLES)(
  "the moderation screen offers a %s the handle_flags cell as the spec says",
  async (role) => {
    const alias = `Holder ${role}`;
    const device = NOT_MEMBERS.includes(role)
      ? await registered(alias)
      : await member(alias, [role]);
    const view = await device.moderation.view();
    const offered = view.scopes.some((s) => s.flagsGrant !== null);
    const isAllowed = specAllowance(SPEC, "handle_flags", role) === "yes";
    expect(offered).toBe(isAllowed);
  },
);
