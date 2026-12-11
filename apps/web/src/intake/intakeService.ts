// A Warden's work on the Reports of a Chapter (REQ-078; ADR-022), as signed events
// kept on the device first (REQ-046). The Keep decides on the next sync, and a step
// another Warden took first wins there (REQ-025).
import {
  callFormOf,
  EVENT,
  type Hex,
  isCallForm,
  type JsonObject,
} from "@gallants/protocol";
import { randomId } from "../account/profileEvent.ts";
import {
  type CircleDeps,
  createCircleWriter,
} from "../circles/circleWriter.ts";
import { REPORT_STEP_VISIBILITY } from "../reports/reportEvents.ts";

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
}

type Act = ReturnType<typeof createCircleWriter>["act"];

/** One Warden's step on an entity, read by Wardens and the reporter unless said. */
const stepWith =
  (act: Act) =>
  (
    scope: string,
    entity: Hex,
    type: string,
    payload: JsonObject,
    visibility = REPORT_STEP_VISIBILITY,
  ) =>
    act(
      scope,
      "qualify_reports",
      { type, auth: null, entity, visibility },
      payload,
    );

/** The Call's fields from the Report as assessed; refuses before anything is written. */
async function callFieldsFor(deps: CircleDeps, scope: string, report: Hex) {
  const view = await (await deps.store()).circle(scope);
  const assessed = view.reports.find((r) => r.entity === report);
  const fields = callFormOf(assessed?.fields ?? {});
  if (!isCallForm(fields)) throw new IncompleteCall();
  return fields;
}

export function createIntakeService(deps: CircleDeps): IntakeService {
  const step = stepWith(createCircleWriter(deps).act);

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
      const fields = await callFieldsFor(deps, scope, report);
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
  };
}
