// What the store worker tells the page about Circles (ADR-020), and the parsers the page
// runs on it: a worker boundary is typed `any`, so a malformed answer fails loudly.
import {
  type CircleKind,
  type Hex,
  isCircleKind,
  isHex128,
  isHex256,
  isRole,
  isVisor,
  type MembershipStatus,
  type Role,
  type Visor,
} from "@gallants/protocol";
import {
  type AssistView,
  type LentRoster,
  parseAssist,
  parseLent,
} from "./assistMessages.ts";
import { parseSummons, type SummonsView } from "./dispatchMessages.ts";
import { type MemberRecord, parseRecord } from "./memberRecords.ts";
import { isRecord } from "./messages.ts";
import {
  type CallView,
  parseCall,
  parseReport,
  type ReportView,
} from "./reportMessages.ts";

import {
  type ConfirmationView,
  parseConfirmation,
  parseRosterEntry,
  type RosterView,
} from "./rosterMessages.ts";

export type {
  AssistView,
  CallView,
  ConfirmationView,
  LentRoster,
  ReportView,
  RosterView,
  SummonsView,
};

export type CircleSummary = {
  scope: string;
  /** Null until a Seneschal's recognition reaches this device. */
  kind: CircleKind | null;
  name: string;
  /** The persona's own membership there, as this device holds it. */
  status: MembershipStatus | null;
};

export type MemberView = {
  persona: Hex;
  status: MembershipStatus;
  visor: Visor;
  /** The members who vouched for this one, each counted once (REQ-071). */
  vouchers: Hex[];
};

/** A grant that stands and is not revoked; `isHeld` when it works now (decision 8). */
export type GrantView = {
  id: Hex;
  entity: Hex;
  grantee: Hex;
  role: Role;
  isHeld: boolean;
};

export type CircleView = {
  scope: string;
  foundingKey: Hex;
  kind: CircleKind | null;
  charter: { [field: string]: string };
  members: MemberView[];
  grants: GrantView[];
  /** Each member's roles and sanctions, ended ones included (ADR-028, decision 9). */
  records: MemberRecord[];
  reports: ReportView[];
  calls: CallView[];
  summonses: SummonsView[];
  /** Standing members with their cards, sorted by persona key. */
  roster: RosterView[];
  confirmations: ConfirmationView[];
  /** Chapters this Circle agreed to assist (ADR-023, decision 15). */
  assists: AssistView[];
  /** Rosters of the Fellowships assisting this Chapter, as far as this device holds them. */
  lent: LentRoster[];
};

const STATUSES: readonly MembershipStatus[] = ["requested", "member", "gone"];

function isStatus(value: unknown): value is MembershipStatus {
  return STATUSES.some((status) => status === value);
}

function fail(what: string): never {
  throw new Error(`store client: the worker sent a malformed ${what}`);
}

function texts(value: unknown, what: string): { [field: string]: string } {
  if (!isRecord(value)) fail(what);
  const out: { [field: string]: string } = {};
  for (const [field, text] of Object.entries(value)) {
    if (typeof text !== "string") fail(`${what} field ${field}`);
    out[field] = text;
  }
  return out;
}

function keys(value: unknown, what: string): Hex[] {
  if (!Array.isArray(value)) fail(what);
  return value.map((key) => (isHex256(key) ? key : fail(what)));
}

function kindOf(value: unknown): CircleKind | null {
  if (value === null || isCircleKind(value)) return value;
  return fail("Circle kind");
}

function parseSummary(value: unknown): CircleSummary {
  if (!isRecord(value)) fail("Circle summary");
  const { scope, name, status } = value;
  if (typeof scope !== "string" || typeof name !== "string") {
    fail("Circle summary");
  }
  if (status !== null && !isStatus(status)) fail("membership status");
  return { scope, name, status, kind: kindOf(value.kind) };
}

export function parseCircles(value: unknown): CircleSummary[] {
  if (!Array.isArray(value)) fail("Circle list");
  return value.map(parseSummary);
}

function parseMember(value: unknown): MemberView {
  if (!isRecord(value)) fail("member");
  const { persona, status, visor } = value;
  if (!isHex256(persona) || !isStatus(status) || !isVisor(visor)) {
    fail("member");
  }
  return { persona, status, visor, vouchers: keys(value.vouchers, "vouch") };
}

function parseGrant(value: unknown): GrantView {
  if (!isRecord(value)) fail("grant");
  const { id, entity, grantee, role, isHeld } = value;
  if (!isHex256(id) || !isHex128(entity) || !isHex256(grantee)) fail("grant");
  if (!isRole(role) || typeof isHeld !== "boolean") fail("grant");
  return { id, entity, grantee, role, isHeld };
}

export function parseCircle(value: unknown): CircleView {
  if (!isRecord(value)) fail("Circle");
  const { scope, foundingKey, members, grants, reports, calls } = value;
  const { roster, confirmations, summonses, assists, lent, records } = value;
  if (!Array.isArray(records)) fail("member records");
  if (!Array.isArray(assists) || !Array.isArray(lent)) fail("assists");
  if (!Array.isArray(roster) || !Array.isArray(confirmations)) fail("roster");
  if (!Array.isArray(summonses)) fail("Summons list");
  if (typeof scope !== "string" || !isHex256(foundingKey)) fail("Circle");
  if (!Array.isArray(members) || !Array.isArray(grants)) fail("Circle");
  if (!Array.isArray(reports) || !Array.isArray(calls)) fail("Circle");
  return {
    scope,
    foundingKey,
    kind: kindOf(value.kind),
    charter: texts(value.charter, "Charter"),
    members: members.map(parseMember),
    grants: grants.map(parseGrant),
    records: records.map(parseRecord),
    reports: reports.map(parseReport),
    calls: calls.map(parseCall),
    summonses: summonses.map(parseSummons),
    roster: roster.map(parseRosterEntry),
    confirmations: confirmations.map(parseConfirmation),
    assists: assists.map(parseAssist),
    lent: lent.map(parseLent),
  };
}
