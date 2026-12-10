// One holder per role for TEST-020: each holds its role in the test Circle and in the
// Order, granted by the founding key, so every cell asks the table and nothing else.
// Holders of Circle roles are named members; Warden, Marshal and Steward also hold
// Gallant status (decision 8). A Visitor and a Seneschal are not members (SPEC-013).
import {
  type Action,
  EVENT,
  type Hex,
  type KeyPair,
  membershipEntity,
  ORDER_SCOPE,
  publicKeyOf,
  ROLES,
  type Role,
  type SignedEvent,
} from "@gallants/protocol";
import {
  CIRCLE,
  DARA,
  entityId,
  makeEvent,
  ROOT,
  reportFields,
  summonsFields,
} from "@gallants/protocol/testing";

const SETUP_LAMPORT = 3;
const CELL_LAMPORT = 10;
const NOT_MEMBERS: readonly Role[] = ["visitor", "seneschal"];
const QUALIFIED: readonly Role[] = ["warden", "marshal", "steward"];

export type Holder = {
  role: Role;
  keys: KeyPair;
  circleGrant: SignedEvent;
  orderGrant: SignedEvent;
};

function keysOf(n: number): KeyPair {
  // Invented keys, one per role, far from the fixtures' own.
  const secretKey = (0xa0 + n).toString(16).padStart(64, "0");
  return { secretKey, publicKey: publicKeyOf(secretKey) };
}

const grant = (to: Hex, role: string, scope: string) =>
  makeEvent({
    type: EVENT.roleGranted,
    by: ROOT,
    entity: entityId(`matrix-${scope}-${role}-${to}`),
    lamport: SETUP_LAMPORT,
    scope,
    fields: { grantee: to, role },
  });

export const HOLDERS: readonly Holder[] = ROLES.map((role, n) => {
  const keys = keysOf(n);
  return {
    role,
    keys,
    circleGrant: grant(keys.publicKey, role, CIRCLE),
    orderGrant: grant(keys.publicKey, role, ORDER_SCOPE),
  };
});

/** What the Keep must hold before the cells: joins, grants and Gallant status. */
export function matrixSetup(): SignedEvent[] {
  return HOLDERS.flatMap(({ role, keys, circleGrant, orderGrant }) => {
    const events = [circleGrant, orderGrant];
    if (!NOT_MEMBERS.includes(role)) {
      events.push(
        makeEvent({
          type: EVENT.membershipJoined,
          by: keys,
          entity: membershipEntity(CIRCLE, keys.publicKey),
          lamport: 2,
          fields: { visor: "named" },
        }),
      );
    }
    if (QUALIFIED.includes(role)) {
      events.push(grant(keys.publicKey, "gallant", CIRCLE));
    }
    return events;
  });
}

const label = (h: Holder, what: string) => `matrix-${what}-${h.role}`;

/** A probe only some may read, written by Dara, a member who holds no role. */
export function probe(visibility: string): SignedEvent {
  return makeEvent({
    type: EVENT.reportSubmitted,
    by: DARA,
    entity: entityId(`probe-${visibility}`),
    lamport: CELL_LAMPORT,
    visibility,
    fields: reportFields("Invented probe"),
  });
}

type Cell = (h: Holder) => SignedEvent[];

function cited(h: Holder, type: string, fields: object, scope = CIRCLE) {
  return makeEvent({
    type,
    by: h.keys,
    entity: entityId(label(h, type)),
    lamport: CELL_LAMPORT + 1,
    scope,
    auth: scope === CIRCLE ? h.circleGrant : h.orderGrant,
    fields: { ...fields },
  });
}

/**
 * For each action the protocol enforces, the events a holder writes to take it; the
 * last one is the one the table decides.
 */
export const CELLS: Partial<Record<Action, Cell>> = {
  submit_report: (h) => [
    makeEvent({
      type: EVENT.reportSubmitted,
      by: h.keys,
      entity: entityId(label(h, "report")),
      lamport: CELL_LAMPORT,
      fields: reportFields("Invented request"),
    }),
  ],
  vouch: (h) => [cited(h, EVENT.vouchGiven, { member: DARA.publicKey })],
  qualify_reports: (h) => {
    const report = makeEvent({
      type: EVENT.reportSubmitted,
      by: DARA,
      entity: entityId(label(h, EVENT.reportReviewStarted)),
      lamport: CELL_LAMPORT,
      fields: reportFields("Invented request"),
    });
    return [report, cited(h, EVENT.reportReviewStarted, {})];
  },
  dispatch_calls: (h) => [
    cited(
      h,
      EVENT.summonsSent,
      summonsFields(entityId(label(h, "call")), DARA.publicKey),
    ),
  ],
  manage_members: (h) => [
    cited(h, EVENT.roleGranted, { grantee: DARA.publicKey, role: "herald" }),
  ],
  manage_order: (h) => [
    cited(
      h,
      EVENT.circleRecognized,
      { circle: keysOf(ROLES.length + 1).publicKey, kind: "fellowship" },
      ORDER_SCOPE,
    ),
  ],
};

/** Reads the table governs, by the visibility a probe carries. */
export const READS: Partial<Record<Action, string>> = {
  read_circle_content: "circle",
  qualify_reports: "role:warden",
  dispatch_calls: "role:marshal",
};

/**
 * Actions with no event or read yet: their features are not built, so their cells wait.
 * A new action must land in CELLS, READS or here, or the coverage test fails.
 */
export const NOT_BUILT: Partial<Record<Action, string>> = {
  read_order_content: "the Chronicle and public Quests",
  post_in_circle: "Circle posts",
  publish_circle_news: "Circle news, pins and urgency",
  join_quests: "Quests and Musters",
  propose_quest: "Quests",
  be_summoned: "matching by role (Summonses name any persona today)",
  handle_flags: "flags and sanctions",
  view_audit_log: "the audit log",
};
