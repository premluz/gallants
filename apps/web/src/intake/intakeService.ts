// A Warden's work on the Reports of a Chapter (REQ-078; ADR-022), as signed events
// kept on the device first (REQ-046). The Keep decides on the next sync, and a step
// another Warden took first wins there (REQ-025).
import {
  callFormOf,
  circleScopeOf,
  EVENT,
  type Hex,
  isCallForm,
  type JsonObject,
  REPORT_OPTIONAL,
  REPORT_REQUIRED,
} from "@gallants/protocol";
import { randomId } from "../account/profileEvent.ts";
import { parseCircleCode } from "../circles/circleEvents.ts";
import {
  type CircleDeps,
  createCircleWriter,
} from "../circles/circleWriter.ts";
import { REPORT_STEP_VISIBILITY } from "../reports/reportEvents.ts";
import type { OrderQueueView } from "../store/keepMessages.ts";
import { type Desk, deskOf } from "./intakeDesk.ts";

/** Corrections, marks and notes are for Wardens only (ADR-022, decision 1). */
const ASSESSMENT_VISIBILITY = "role:warden";
/** Marshals read the qualification too, to know which Call stands (ADR-024). */
const QUALIFIED_VISIBILITY = `${REPORT_STEP_VISIBILITY}+role:marshal`;
/** A Call is read by those who qualify and those who dispatch (decision 2). */
export const CALL_VISIBILITY = "role:warden+role:marshal";

export class IncompleteCall extends Error {
  constructor() {
    super("Intake: the Report lacks a field a Call needs");
    this.name = "IncompleteCall";
  }
}

export class NotAChapter extends Error {
  constructor() {
    super("Intake: that is not the code of another Chapter of the Order");
    this.name = "NotAChapter";
  }
}

export interface IntakeService {
  startReview(scope: string, report: Hex): Promise<void>;
  /** Corrections to form fields, urgency, the sensitive mark, crafts, count, a note. */
  assess(
    scope: string,
    report: Hex,
    fields: Record<string, string>,
  ): Promise<void>;
  ask(scope: string, report: Hex, question: string): Promise<void>;
  /** Opens a Call from the Report as assessed; returns the Call's entity. */
  qualify(scope: string, report: Hex): Promise<Hex>;
  merge(scope: string, report: Hex, into: Hex): Promise<void>;
  /** `to` names the emergency or public service the person was sent to (REQ-079). */
  refer(scope: string, report: Hex, to: string): Promise<void>;
  /** The reporter reads `reason` (ADR-021, decision 6). */
  reject(scope: string, report: Hex, reason: string): Promise<void>;
  /** Passes the Report to the Chapter whose Circle code this is (decision 7). */
  passOn(scope: string, report: Hex, code: string): Promise<void>;
  /** The Order's Reports, for a persona of this device that is a Warden there. */
  orderQueue(): Promise<OrderQueueView>;
}

type Writer = ReturnType<typeof createCircleWriter>;

/** One Warden's step on an entity, read by Wardens and the reporter unless said. */
const stepWith =
  (deps: CircleDeps, writer: Writer) =>
  async (
    scope: string,
    entity: Hex,
    type: string,
    payload: JsonObject,
    visibility = REPORT_STEP_VISIBILITY,
  ) => {
    const { by, grant } = await deskOf(deps, writer, scope);
    const what = { type, auth: grant, entity, visibility };
    await writer.record(by, scope, what, payload);
  };

/** The Call's fields from the Report as assessed; refuses before anything is written. */
async function callFieldsFor(desk: Desk, report: Hex) {
  const assessed = desk.reports.find((r) => r.entity === report);
  const fields = callFormOf(assessed?.fields ?? {});
  if (!isCallForm(fields)) throw new IncompleteCall();
  return fields;
}

/**
 * The receiving Chapter's founding key. A code the Order does not recognize as a
 * Chapter is refused: the Report would stand `transferred` with a copy no Keep takes.
 */
async function receiverOf(deps: CircleDeps, scope: string, code: string) {
  const to = parseCircleCode(code)?.foundingKey;
  const chapters = await (await deps.store()).chapters();
  if (to === undefined || !chapters.includes(to)) throw new NotAChapter();
  if (circleScopeOf(to) === scope) throw new NotAChapter();
  return to;
}

/**
 * What the copy says: the form as assessed, without the Wardens' marks and note, which
 * its reporter must not read and the receiving Wardens set themselves.
 */
function formOf(assessed: Readonly<Record<string, string>>): JsonObject {
  const form: Record<string, string> = {};
  for (const field of [...REPORT_REQUIRED, ...REPORT_OPTIONAL]) {
    const value = assessed[field];
    if (value !== undefined) form[field] = value;
  }
  return form;
}

export function createIntakeService(deps: CircleDeps): IntakeService {
  const writer = createCircleWriter(deps);
  const step = stepWith(deps, writer);
  const desk = (scope: string) => deskOf(deps, writer, scope);

  return {
    startReview: (scope, report) =>
      step(scope, report, EVENT.reportReviewStarted, {}),
    assess: (scope, report, fields) =>
      step(
        scope,
        report,
        EVENT.reportAssessed,
        { fields: { ...fields } },
        ASSESSMENT_VISIBILITY,
      ),
    ask: (scope, report, question) =>
      step(scope, report, EVENT.reportInfoRequested, { question }),
    async qualify(scope, report) {
      const fields = await callFieldsFor(await desk(scope), report);
      const call = randomId();
      await step(
        scope,
        report,
        EVENT.reportQualified,
        { call },
        QUALIFIED_VISIBILITY,
      );
      const opened = { report, fields };
      await step(scope, call, EVENT.callOpened, opened, CALL_VISIBILITY);
      return call;
    },
    merge: (scope, report, into) =>
      step(scope, report, EVENT.reportMerged, { into }),
    refer: (scope, report, to) =>
      step(scope, report, EVENT.reportReferred, { to }),
    reject: (scope, report, reason) =>
      step(scope, report, EVENT.reportRejected, { reason }),
    async orderQueue() {
      const { named, masked } = await writer.personas();
      const personas = [named.publicKey, masked.publicKey];
      return (await deps.store()).orderQueue(personas);
    },
    async passOn(scope, report, code) {
      const to = await receiverOf(deps, scope, code);
      const { by, reports } = await desk(scope);
      const original = reports.find((r) => r.entity === report);
      if (original === undefined) throw new Error("Intake: no such Report");
      const copy = randomId();
      await step(scope, report, EVENT.reportTransferred, { to, as: copy });
      // One author signs both, which is how the receiving Keep knows the copy.
      const what = {
        type: EVENT.reportSubmitted,
        auth: null,
        entity: copy,
        visibility: REPORT_STEP_VISIBILITY,
      };
      await writer.record(by, circleScopeOf(to), what, {
        fields: formOf(original.fields),
        origin: `${scope}#${report}`,
        reporter: original.reporter ?? original.creator,
      });
    },
  };
}
