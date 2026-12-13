// What the store worker tells the page about Reports and Calls (ADR-021, ADR-022), and
// the parsers the page runs on it: a worker boundary is typed `any`.
import {
  type Hex,
  isHex128,
  isHex256,
  type ReportStep,
} from "@gallants/protocol";
import { isRecord } from "./messages.ts";

/**
 * A Report as this device may read it: every one for a Warden, a member's own. The
 * fields are the form with Wardens' assessments laid over it, where the device holds
 * them.
 */
export type ReportView = {
  entity: Hex;
  status: string;
  creator: Hex;
  /** Whom a Report passed on from another Chapter names as its reporter. */
  reporter: Hex | null;
  fields: { [field: string]: string };
  /** The reporter's clock when the Report was written; advisory. */
  written: number;
  steps: ReportStep[];
  /** The Call a qualification opened, the Report it was merged into, where it went. */
  call: Hex | null;
  into: Hex | null;
  moved: { to: Hex; as: Hex } | null;
};

/** A Call for Aid with its closure, the places taken and the reporter's feedback. */
export type CallView = {
  entity: Hex;
  report: Hex;
  creator: Hex;
  opened: number;
  fields: { [field: string]: string };
  isOpen: boolean;
  /** How a Marshal closed it; null while open. */
  outcome: string | null;
  /** Places taken: Summonses confirmed or done. */
  taken: number;
  /** Whether help arrived, as the reporter last said (`yes` or `no`). */
  helped: string | null;
};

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

const entityOrNull = (value: unknown, what: string): Hex | null =>
  value === null ? null : isHex128(value) ? value : fail(what);

function parseStep(value: unknown): ReportStep {
  if (!isRecord(value)) fail("Report step");
  const { id, type, author, at, text, changes } = value;
  if (!isHex256(id) || !isHex256(author) || typeof type !== "string") {
    fail("Report step");
  }
  if (typeof at !== "number") fail("Report step");
  if (text !== null && typeof text !== "string") fail("Report step");
  return {
    id,
    type,
    author,
    at,
    text,
    changes: changes === null ? null : texts(changes, "assessment"),
  };
}

function parseMoved(value: unknown): ReportView["moved"] {
  if (value === null) return null;
  if (!isRecord(value) || !isHex256(value.to) || !isHex128(value.as)) {
    fail("transfer");
  }
  return { to: value.to, as: value.as };
}

export function parseReport(value: unknown): ReportView {
  if (!isRecord(value)) fail("Report");
  const { entity, status, creator, reporter, written, steps } = value;
  if (!isHex128(entity) || !isHex256(creator)) fail("Report");
  if (reporter !== null && !isHex256(reporter)) fail("Report");
  if (typeof status !== "string" || typeof written !== "number") {
    fail("Report");
  }
  if (!Array.isArray(steps)) fail("Report log");
  return {
    entity,
    status,
    creator,
    reporter,
    written,
    fields: texts(value.fields, "Report"),
    steps: steps.map(parseStep),
    call: entityOrNull(value.call, "Call id"),
    into: entityOrNull(value.into, "merge"),
    moved: parseMoved(value.moved),
  };
}

export function parseCall(value: unknown): CallView {
  if (!isRecord(value)) fail("Call");
  const { entity, report, creator, opened } = value;
  if (!isHex128(entity) || !isHex128(report) || !isHex256(creator)) {
    fail("Call");
  }
  if (typeof opened !== "number") fail("Call");
  const { isOpen, outcome, taken, helped } = value;
  if (typeof isOpen !== "boolean" || typeof taken !== "number") fail("Call");
  if (outcome !== null && typeof outcome !== "string") fail("Call outcome");
  if (helped !== null && typeof helped !== "string") fail("Call feedback");
  return {
    entity,
    report,
    creator,
    opened,
    fields: texts(value.fields, "Call"),
    isOpen,
    outcome,
    taken,
    helped,
  };
}
