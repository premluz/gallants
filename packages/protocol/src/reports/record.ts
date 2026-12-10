// A Report as its log tells it: the form with Wardens' assessments laid over it, and
// each step for the reader (ADR-022, decision 1). Built from events the Report machine
// applied, so a step that lost to another never shows.

import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../schemas.ts";

/** One step of a Report's log, with what its author wrote for the reader. */
export type ReportStep = {
  /** The event's id. */
  id: string;
  type: string;
  author: string;
  /** The author's clock, advisory only. */
  at: number;
  text: string | null;
  /** What an assessment set, by field; null for every other step. */
  changes: { [field: string]: string } | null;
};

export type ReportRecord = {
  /** The submitted form, then each assessment in protocol order, later values winning. */
  fields: { [field: string]: string };
  /** The reporter's clock when the Report was written; advisory (REQ-084). */
  written: number;
  /** The key a Report passed on from elsewhere names as its reporter. */
  reporter: string | null;
  /** Where a Report passed on came from, as its copy says. */
  origin: string | null;
  /** The Call an accepted qualification opened. */
  call: string | null;
  /** The Report this one was merged into. */
  into: string | null;
  /** The Chapter and the entity this Report was passed on to. */
  moved: { to: string; as: string } | null;
  /** Whether help arrived, as the reporter last said (`yes` or `no`). */
  helped: string | null;
  steps: ReportStep[];
};

const STEP_TEXT_FIELDS = ["question", "info", "reason", "to", "note"] as const;

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function textsOf(value: unknown): { [field: string]: string } {
  const fields: { [field: string]: string } = {};
  if (typeof value !== "object" || value === null) return fields;
  for (const [field, item] of Object.entries(value)) {
    if (typeof item === "string") fields[field] = item;
  }
  return fields;
}

function stepText(event: SignedEvent): string | null {
  // A transfer's `to` is a key, not words for the reader.
  if (event.header.type === EVENT.reportTransferred) return null;
  for (const field of STEP_TEXT_FIELDS) {
    const value = text(event.payload?.[field]);
    if (value !== null) return value;
  }
  return null;
}

function stepOf(event: SignedEvent): ReportStep {
  const isAssessment = event.header.type === EVENT.reportAssessed;
  return {
    id: event.id,
    type: event.header.type,
    author: event.header.author,
    at: event.header.created_at,
    text: stepText(event),
    changes: isAssessment ? textsOf(event.payload?.fields) : null,
  };
}

function emptyRecord(): ReportRecord {
  return {
    fields: {},
    written: 0,
    reporter: null,
    origin: null,
    call: null,
    into: null,
    moved: null,
    helped: null,
    steps: [],
  };
}

function apply(record: ReportRecord, event: SignedEvent): void {
  const { type, created_at } = event.header;
  const payload = event.payload ?? {};
  if (type === EVENT.reportSubmitted) {
    record.fields = textsOf(payload.fields);
    record.written = created_at;
    record.reporter = text(payload.reporter);
    record.origin = text(payload.origin);
  } else if (type === EVENT.reportAssessed) {
    Object.assign(record.fields, textsOf(payload.fields));
  } else if (type === EVENT.reportQualified) {
    record.call = text(payload.call);
  } else if (type === EVENT.reportFeedback) {
    record.helped = text(payload.helped);
  } else if (type === EVENT.reportMerged) {
    record.into = text(payload.into);
  } else if (type === EVENT.reportTransferred) {
    const to = text(payload.to);
    const as = text(payload.as);
    record.moved = to !== null && as !== null ? { to, as } : null;
  }
  record.steps.push(stepOf(event));
}

/** `applied` holds a scope's Report events the machine accepted, in protocol order. */
export function reportRecords(applied: readonly SignedEvent[]): {
  [entity: string]: ReportRecord;
} {
  const records = new Map<string, ReportRecord>();
  for (const event of applied) {
    const { entity, type } = event.header;
    if (type === EVENT.reportSubmitted) records.set(entity, emptyRecord());
    const record = records.get(entity);
    if (record !== undefined) apply(record, event);
  }
  return Object.fromEntries(records);
}
