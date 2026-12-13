// The Keep console's messages (ADR-028, decisions 13 and 15): what this device holds of
// the Order for a holder of `manage_order`, and the Keep's `GET /keep/status`, which
// the worker passes through for the page to check.
import {
  type CircleKind,
  type Hex,
  isCircleKind,
  isHex256,
  type KeyPair,
} from "@gallants/protocol";
import { parseIdentity } from "./imageMessages.ts";
import { isRecord } from "./messages.ts";
import { fail, hex, list, num, orNull, str } from "./questMessages.ts";
import { parseReport, type ReportView } from "./reportMessages.ts";
import { parseSkills, type SkillsView } from "./skillMessages.ts";

export type OrderRights = {
  persona: Hex;
  /** The grant in the Order that allows the work, cited by each event of it. */
  grant: Hex;
};

/** The Order's Reports for a holder of `qualify_reports` there (ADR-022, decision 9). */
export type OrderQueueView = {
  rights: OrderRights | null;
  reports: ReportView[];
};

export type Recognized = { foundingKey: Hex; kind: CircleKind };

export type KeepConsoleView = {
  rights: OrderRights | null;
  recognized: Recognized[];
  skills: SkillsView;
  /** Events this device made that the Keep has not accepted yet (decision 15). */
  waiting: number;
};

export type HostedCircle = {
  scope: string;
  recognized: CircleKind | null;
  events: number;
  bytes: number;
};

export type KeepStatus = {
  circles: HostedCircle[];
  sync: { sessions: number; refusals: number };
  /** Null reads as unknown: the host's backup job recorded none. */
  lastBackup: number | null;
  version: string | null;
};

export type KeepCall =
  | { kind: "keepConsole"; personas: Hex[] }
  | { kind: "orderQueue"; personas: Hex[] }
  | { kind: "keepStatus"; keep: string; identity: KeyPair };

export function parseKeepCall(input: Record<string, unknown>): KeepCall | null {
  const { kind, personas, keep } = input;
  if (
    (kind === "keepConsole" || kind === "orderQueue") &&
    Array.isArray(personas)
  ) {
    return personas.every(isHex256) ? { kind, personas } : null;
  }
  const identity = parseIdentity(input.identity);
  if (kind === "keepStatus" && typeof keep === "string" && identity !== null) {
    return { kind, keep, identity };
  }
  return null;
}

const kindOf = (value: unknown): CircleKind =>
  isCircleKind(value) ? value : fail("Circle kind");

function parseRights(value: unknown): OrderRights {
  if (!isRecord(value)) fail("Order rights");
  return { persona: hex(value.persona), grant: hex(value.grant) };
}

export function parseOrderQueue(value: unknown): OrderQueueView {
  if (!isRecord(value)) fail("Order queue");
  return {
    rights: orNull(value.rights, parseRights),
    reports: list(value.reports, "Reports").map(parseReport),
  };
}

function parseRecognized(value: unknown): Recognized {
  if (!isRecord(value)) fail("recognition");
  return { foundingKey: hex(value.foundingKey), kind: kindOf(value.kind) };
}

export function parseKeepConsole(value: unknown): KeepConsoleView {
  if (!isRecord(value)) fail("Keep console");
  return {
    rights: orNull(value.rights, parseRights),
    recognized: list(value.recognized, "recognitions").map(parseRecognized),
    skills: parseSkills(value.skills),
    waiting: num(value.waiting, "waiting count"),
  };
}

function parseHosted(value: unknown): HostedCircle {
  if (!isRecord(value)) fail("hosted Circle");
  return {
    scope: str(value.scope, "scope"),
    recognized: orNull(value.recognized, kindOf),
    events: num(value.events, "event count"),
    bytes: num(value.bytes, "bytes stored"),
  };
}

export function parseKeepStatus(value: unknown): KeepStatus {
  if (!isRecord(value) || !isRecord(value.sync)) fail("Keep status");
  return {
    circles: list(value.circles, "hosted Circles").map(parseHosted),
    sync: {
      sessions: num(value.sync.sessions, "sessions"),
      refusals: num(value.sync.refusals, "refusals"),
    },
    lastBackup: orNull(value.lastBackup, (v) => num(v, "last backup")),
    version: orNull(value.version, (v) => str(v, "version")),
  };
}
