// TEST-020 on the client for the view_audit_log cell (ADR-028, decision 7): the audit
// log is offered to each role as SPEC-013's table says, as the Keep's matrix does. The
// Visitor and the Seneschal join no Circle, so they are offered nothing.
import { specAllowance, specMatrix } from "@gallants/keep/spec-matrix";
import { ROLES, type Role } from "@gallants/protocol";
import { expect, test } from "vitest";
import { member, registered } from "../dispatch/testing/relay.ts";

const SPEC = specMatrix();
const NOT_MEMBERS: readonly Role[] = ["visitor", "seneschal"];

test.each(ROLES)(
  "the audit log is offered to a %s as the spec says",
  async (role) => {
    const alias = `Holder ${role}`;
    const device = NOT_MEMBERS.includes(role)
      ? await registered(alias)
      : await member(alias, [role]);
    const offered = (await device.audit.view()).scopes.length > 0;
    const isAllowed = specAllowance(SPEC, "view_audit_log", role) === "yes";
    expect(offered).toBe(isAllowed);
  },
);
