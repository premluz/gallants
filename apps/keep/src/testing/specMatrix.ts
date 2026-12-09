// SPEC-013's permission matrix as the spec writes it, read from the Markdown, so the
// generated tests of TEST-020 check every layer against the spec and not against the
// table they share (REQ-120). Node.js only: it reads the file.
import { readFileSync } from "node:fs";
import {
  type Action,
  type Allowance,
  isRole,
  PERMISSIONS,
  ROLES,
  type Role,
} from "@gallants/protocol";

const SPEC = new URL(
  "../../../../docs/specs/SPEC-013-roles-and-permissions.md",
  import.meta.url,
);
const SECTION = "## Permission matrix";
const FIRST_COLUMN = "Action";

/** The spec's row labels; a renamed row fails the coverage check, not silently. */
const ROWS: Readonly<Record<string, Action>> = {
  "Submit a Report": "submit_report",
  "Read Order Chronicle, public Quests": "read_order_content",
  "Read Circle content": "read_circle_content",
  "Post in a Circle": "post_in_circle",
  "Publish Circle news, pin, mark urgent": "publish_circle_news",
  "Join Quests and Musters": "join_quests",
  "Propose a Quest": "propose_quest",
  "Vouch (Accolade)": "vouch",
  "Be summoned to a Call": "be_summoned",
  "Read and qualify Reports": "qualify_reports",
  "Handle flags, apply sanctions": "handle_flags",
  "Read Calls, match, send Summons": "dispatch_calls",
  "Manage members, roles, settings": "manage_members",
  "View the Circle's audit log": "view_audit_log",
  "Found Circles, edit the skill list, manage the Keep": "manage_order",
};

const CELLS: Readonly<Record<string, Allowance>> = {
  yes: "yes",
  no: "no",
  member: "member",
  "if allowed": "if_allowed",
  "non-sensitive only": "non_sensitive_only",
};

export type SpecMatrix = ReadonlyMap<Action, ReadonlyMap<Role, Allowance>>;

function cellsOf(line: string): string[] {
  return line
    .split("|")
    .slice(1, -1)
    .map((cell) => cell.trim());
}

function tableLines(markdown: string): string[] {
  const start = markdown.indexOf(SECTION);
  if (start < 0) throw new Error(`SPEC-013 has no "${SECTION}" section`);
  const lines = markdown.slice(start).split("\n");
  const first = lines.findIndex((line) => line.startsWith("|"));
  const rest = lines.slice(first);
  const end = rest.findIndex((line) => !line.startsWith("|"));
  return end < 0 ? rest : rest.slice(0, end);
}

function rolesOf(header: string): Role[] {
  const [label, ...columns] = cellsOf(header);
  if (label !== FIRST_COLUMN) throw new Error(`unexpected header ${header}`);
  return columns.map((column) => {
    const role = column.toLowerCase();
    if (!isRole(role))
      throw new Error(`SPEC-013 column "${column}" is no role`);
    return role;
  });
}

function rowOf(
  line: string,
  roles: readonly Role[],
): [Action, Map<Role, Allowance>] {
  const [name = "", ...cells] = cellsOf(line);
  const action = ROWS[name];
  if (action === undefined)
    throw new Error(`SPEC-013 row "${name}" is unmapped`);
  if (cells.length !== roles.length) {
    throw new Error(`SPEC-013 row "${name}" has ${cells.length} cells`);
  }
  const row = new Map<Role, Allowance>();
  cells.forEach((text, n) => {
    const allowance = CELLS[text];
    const role = roles[n];
    if (allowance === undefined || role === undefined) {
      throw new Error(`SPEC-013 row "${name}" has unreadable cell "${text}"`);
    }
    row.set(role, allowance);
  });
  return [action, row];
}

export function specMatrix(): SpecMatrix {
  const [header, , ...rows] = tableLines(readFileSync(SPEC, "utf8"));
  if (header === undefined) throw new Error("SPEC-013's matrix has no header");
  const roles = rolesOf(header);
  const absent = ROLES.filter((role) => !roles.includes(role));
  if (absent.length > 0) throw new Error(`SPEC-013 lacks ${absent.join(", ")}`);
  const matrix = new Map(rows.map((line) => rowOf(line, roles)));
  const read = new Set<string>(matrix.keys());
  const missing = Object.keys(PERMISSIONS).filter(
    (action) => !read.has(action),
  );
  if (missing.length > 0)
    throw new Error(`SPEC-013 lacks ${missing.join(", ")}`);
  return matrix;
}

/** The spec's cell, failing loudly where the spec says nothing. */
export function specAllowance(
  matrix: SpecMatrix,
  action: Action,
  role: Role,
): Allowance {
  const cell = matrix.get(action)?.get(role);
  if (cell === undefined)
    throw new Error(`SPEC-013 has no cell ${action}/${role}`);
  return cell;
}
