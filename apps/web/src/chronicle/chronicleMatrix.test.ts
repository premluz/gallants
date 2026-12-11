// TEST-020 on the client for the Chronicle's cells (ADR-025, decisions 1 and 2): what
// the feed offers each role follows SPEC-013's table, as the Keep's matrix does. Every
// holder has a grant in the Circle and in the Order; the Visitor and the Seneschal
// join no Circle. A Squire's "if allowed" reads no here: no Charter allows it.
import { specAllowance, specMatrix } from "@gallants/keep/spec-matrix";
import { EVENT, ORDER_SCOPE, ROLES, type Role } from "@gallants/protocol";
import { entityId, makeEvent, ROOT } from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { member, registered } from "../dispatch/testing/relay.ts";
import type { ChronicleView } from "../store/chronicleMessages.ts";

const SPEC = specMatrix();
const NOT_MEMBERS: readonly Role[] = ["visitor", "seneschal"];
const ORDER_GRANT_LAMPORT = 1;

async function feedOf(role: Role): Promise<ChronicleView> {
  const alias = `Holder ${role}`;
  const device = NOT_MEMBERS.includes(role)
    ? await registered(alias)
    : await member(alias, [role]);
  device.events.push(
    makeEvent({
      type: EVENT.roleGranted,
      by: ROOT,
      entity: entityId(`order-${role}`),
      lamport: ORDER_GRANT_LAMPORT,
      scope: ORDER_SCOPE,
      fields: { grantee: device.me, role },
    }),
  );
  return device.chronicle.view();
}

const ACTIONS = [
  "post_in_circle",
  "publish_circle_news",
  "read_order_content",
] as const;

const offered: Record<
  (typeof ACTIONS)[number],
  (view: ChronicleView) => boolean
> = {
  post_in_circle: (view: ChronicleView) =>
    view.scopes.some((s) => s.scope !== ORDER_SCOPE && s.mayPost),
  publish_circle_news: (view: ChronicleView) =>
    view.scopes.some((s) => s.scope !== ORDER_SCOPE && s.mayPublish),
  read_order_content: (view: ChronicleView) =>
    view.scopes.some((s) => s.scope === ORDER_SCOPE),
};

test.each(ROLES)(
  "the feed offers a %s the Chronicle's cells as the spec says",
  async (role) => {
    const view = await feedOf(role);
    for (const action of ACTIONS) {
      const isAllowed = specAllowance(SPEC, action, role) === "yes";
      expect({ action, offered: offered[action](view) }).toEqual({
        action,
        offered: isAllowed,
      });
    }
  },
);
