// The audit log and overview as the store worker sends them (ADR-028, decisions 7, 8
// and 14), parsed like every other answer of the worker: a malformed one fails loudly.
import type { Hex, ShownCount } from "@gallants/protocol";
import { isRecord } from "./messages.ts";
import { fail, hex, list, num, orNull, str } from "./questMessages.ts";

/** A Circle where this device's persona may read the log, by the same table. */
export type AuditRights = {
  scope: string;
  name: string;
  persona: Hex;
  auditGrant: Hex;
  /** When the log last synced to this device; null if never. */
  syncedAt: number | null;
};

export type Delivered = { persona: Hex; name: string | null; at: number };

/** One header: who did what, when, on which item; never what it said. */
export type AuditEntry = {
  id: Hex;
  scope: string;
  type: string;
  author: Hex;
  authorName: string | null;
  entity: Hex;
  createdAt: number;
  deliveredTo: Delivered[];
};

/** Counts with small cells hidden (REQ-132); a time from fewer than 5 cases too. */
export type Overview = {
  scope: string;
  reports: { state: string; count: ShownCount }[];
  /** Median milliseconds from a Report to its first assessment. */
  firstAssessment: number | "fewer_than_5";
  callsClosed: ShownCount;
  gallantsWithDeed: ShownCount;
};

export type AuditView = {
  scopes: AuditRights[];
  entries: AuditEntry[];
  overviews: Overview[];
};

const shown = (value: unknown, what: string): ShownCount =>
  value === "fewer_than_5" ? value : num(value, what);

function parseRights(value: unknown): AuditRights {
  if (!isRecord(value)) fail("audit rights");
  return {
    scope: str(value.scope, "audit scope"),
    name: str(value.name, "audit name"),
    persona: hex(value.persona),
    auditGrant: hex(value.auditGrant),
    syncedAt: orNull(value.syncedAt, (v) => num(v, "synced")),
  };
}

function parseDelivered(value: unknown): Delivered {
  if (!isRecord(value)) fail("delivery");
  return {
    persona: hex(value.persona),
    name: orNull(value.name, (v) => str(v, "delivery name")),
    at: num(value.at, "delivery time"),
  };
}

function parseEntry(value: unknown): AuditEntry {
  if (!isRecord(value)) fail("audit entry");
  return {
    id: hex(value.id),
    scope: str(value.scope, "entry scope"),
    type: str(value.type, "entry type"),
    author: hex(value.author),
    authorName: orNull(value.authorName, (v) => str(v, "author name")),
    entity: str(value.entity, "entry item"),
    createdAt: num(value.createdAt, "entry time"),
    deliveredTo: list(value.deliveredTo, "deliveries").map(parseDelivered),
  };
}

function parseState(value: unknown): Overview["reports"][number] {
  if (!isRecord(value)) fail("report state");
  return {
    state: str(value.state, "state"),
    count: shown(value.count, "state count"),
  };
}

function parseOverview(value: unknown): Overview {
  if (!isRecord(value)) fail("overview");
  return {
    scope: str(value.scope, "overview scope"),
    reports: list(value.reports, "report states").map(parseState),
    firstAssessment: shown(value.firstAssessment, "first assessment"),
    callsClosed: shown(value.callsClosed, "calls closed"),
    gallantsWithDeed: shown(value.gallantsWithDeed, "gallants"),
  };
}

export function parseAudit(value: unknown): AuditView {
  if (!isRecord(value)) fail("audit");
  return {
    scopes: list(value.scopes, "audit rights").map(parseRights),
    entries: list(value.entries, "audit entries").map(parseEntry),
    overviews: list(value.overviews, "overviews").map(parseOverview),
  };
}
