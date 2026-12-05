export const ROLES = [
  "visitor",
  "squire",
  "gallant",
  "herald",
  "warden",
  "marshal",
  "steward",
  "seneschal",
] as const;

export type Role = (typeof ROLES)[number];

export type Allowance =
  | "yes"
  | "no"
  | "member"
  | "if_allowed"
  | "non_sensitive_only";

type Row = Readonly<Record<Role, Allowance>>;

const Y = "yes";
const N = "no";

// Columns follow ROLES, so each row reads like the matrix in SPEC-013.
function row(
  ...cells: [
    Allowance,
    Allowance,
    Allowance,
    Allowance,
    Allowance,
    Allowance,
    Allowance,
    Allowance,
  ]
): Row {
  const [
    visitor,
    squire,
    gallant,
    herald,
    warden,
    marshal,
    steward,
    seneschal,
  ] = cells;
  return {
    visitor,
    squire,
    gallant,
    herald,
    warden,
    marshal,
    steward,
    seneschal,
  };
}

/** The beta permission matrix of SPEC-013, as data (REQ-120). */
export const PERMISSIONS = {
  submit_report: row(Y, Y, Y, Y, Y, Y, Y, Y),
  read_order_content: row(N, Y, Y, Y, Y, Y, Y, Y),
  read_circle_content: row(N, "member", "member", Y, Y, Y, Y, N),
  post_in_circle: row(N, "if_allowed", Y, Y, Y, Y, Y, N),
  publish_circle_news: row(N, N, N, Y, N, N, Y, N),
  join_quests: row(N, Y, Y, Y, Y, Y, Y, N),
  propose_quest: row(N, N, Y, Y, Y, Y, Y, N),
  vouch: row(N, N, Y, Y, Y, Y, Y, N),
  be_summoned: row(N, "non_sensitive_only", Y, Y, Y, Y, Y, N),
  qualify_reports: row(N, N, N, N, Y, N, N, N),
  handle_flags: row(N, N, N, N, Y, N, Y, N),
  dispatch_calls: row(N, N, N, N, N, Y, N, N),
  manage_members: row(N, N, N, N, N, N, Y, N),
  view_audit_log: row(N, N, N, N, N, N, Y, N),
  manage_order: row(N, N, N, N, N, N, N, Y),
} as const satisfies Record<string, Row>;

export type Action = keyof typeof PERMISSIONS;

export function isRole(value: unknown): value is Role {
  return ROLES.some((role) => role === value);
}

export function allowance(role: Role, action: Action): Allowance {
  return PERMISSIONS[action][role];
}

/** True only for an unconditional "yes"; conditional cells need context the caller holds. */
export function roleAllows(role: Role, action: Action): boolean {
  return allowance(role, action) === Y;
}
