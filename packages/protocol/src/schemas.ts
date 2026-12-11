import { isRecord, type JsonObject } from "./canonical.ts";
import { isCircleKind, isVisor } from "./circles/scope.ts";
import { isHex128, isHex256 } from "./crypto.ts";
import {
  isAnswer,
  isBrief,
  isCallOutcome,
  isSummary,
  isTime,
} from "./dispatch/forms.ts";
import { isRole } from "./permissions.ts";
import { isReportForm } from "./reports/form.ts";
import { isAssessment, isCallForm } from "./reports/qualification.ts";

export const EVENT = {
  profileSet: "profile.set",
  skillSet: "skill.set",
  roleGranted: "role.granted",
  roleRevoked: "role.revoked",
  circleRecognized: "circle.recognized",
  charterSet: "charter.set",
  membershipJoined: "membership.joined",
  membershipAdmitted: "membership.admitted",
  membershipLeft: "membership.left",
  membershipRemoved: "membership.removed",
  vouchGiven: "vouch.given",
  assistAgreed: "assist.agreed",
  reportSubmitted: "report.submitted",
  reportReviewStarted: "report.review_started",
  reportInfoRequested: "report.info_requested",
  reportInfoAdded: "report.info_added",
  reportQualified: "report.qualified",
  reportMerged: "report.merged",
  reportReferred: "report.referred",
  reportRejected: "report.rejected",
  reportWithdrawn: "report.withdrawn",
  reportAssessed: "report.assessed",
  reportTransferred: "report.transferred",
  reportFeedback: "report.feedback",
  callOpened: "call.opened",
  callClosed: "call.closed",
  craftConfirmed: "craft.confirmed",
  summonsSent: "summons.sent",
  summonsAccepted: "summons.accepted",
  summonsDeclined: "summons.declined",
  summonsWithdrawn: "summons.withdrawn",
  summonsConfirmed: "summons.confirmed",
  summonsNote: "summons.note",
  summonsDone: "summons.done",
  deedRecorded: "deed.recorded",
  redacted: "event.redacted",
} as const;

type Kind =
  | "text"
  | "key"
  | "event_id"
  | "entity_id"
  | "role"
  | "text_map"
  | "report_form"
  | "assessment"
  | "call_form"
  | "summary"
  | "brief"
  | "outcome"
  | "answer"
  | "time"
  | "circle_kind"
  | "visor";
type Schema = Readonly<Record<string, Kind>>;

const CHECKS: Readonly<Record<Kind, (value: unknown) => boolean>> = {
  text: (value) => typeof value === "string",
  key: isHex256,
  event_id: isHex256,
  entity_id: isHex128,
  role: isRole,
  circle_kind: isCircleKind,
  visor: isVisor,
  report_form: isReportForm,
  assessment: isAssessment,
  call_form: isCallForm,
  summary: isSummary,
  brief: isBrief,
  outcome: isCallOutcome,
  answer: isAnswer,
  time: isTime,
  text_map: (value) =>
    isRecord(value) &&
    Object.values(value).every((item) => typeof item === "string"),
};

// A breaking change to a payload gets a new type name, so an older client sees an
// unknown type and preserves the event without applying it (REQ-022).
const SCHEMAS: Readonly<Record<string, Schema>> = {
  [EVENT.profileSet]: { fields: "text_map" },
  [EVENT.skillSet]: { skill: "text", fields: "text_map" },
  [EVENT.roleGranted]: { grantee: "key", role: "role" },
  [EVENT.roleRevoked]: {},
  [EVENT.circleRecognized]: { circle: "key", kind: "circle_kind" },
  [EVENT.charterSet]: { fields: "text_map" },
  // An optional `invite` is checked by the membership reducer (ADR-020, decision 6).
  [EVENT.membershipJoined]: { visor: "visor" },
  [EVENT.membershipAdmitted]: { member: "key" },
  [EVENT.membershipLeft]: {},
  [EVENT.membershipRemoved]: { member: "key" },
  [EVENT.vouchGiven]: { member: "key" },
  [EVENT.assistAgreed]: { chapter: "key" },
  [EVENT.reportSubmitted]: { fields: "report_form" },
  [EVENT.reportReviewStarted]: {},
  [EVENT.reportInfoRequested]: { question: "text" },
  [EVENT.reportInfoAdded]: { info: "text" },
  // The Call this qualification opens (ADR-022, decision 2).
  [EVENT.reportQualified]: { call: "entity_id" },
  [EVENT.reportMerged]: { into: "entity_id" },
  [EVENT.reportReferred]: { to: "text" },
  [EVENT.reportRejected]: { reason: "text" },
  [EVENT.reportWithdrawn]: {},
  [EVENT.reportAssessed]: { fields: "assessment" },
  [EVENT.reportTransferred]: { to: "key", as: "entity_id" },
  [EVENT.callOpened]: { report: "entity_id", fields: "call_form" },
  [EVENT.callClosed]: { outcome: "outcome" },
  [EVENT.reportFeedback]: { helped: "answer" },
  [EVENT.craftConfirmed]: { member: "key", craft: "text" },
  // The summary is all a candidate reads before accepting (ADR-023, decision 8).
  [EVENT.summonsSent]: {
    call: "entity_id",
    gallant: "key",
    summary: "summary",
    reply_by: "time",
  },
  [EVENT.summonsAccepted]: {},
  [EVENT.summonsDeclined]: {},
  [EVENT.summonsWithdrawn]: {},
  [EVENT.summonsConfirmed]: { fields: "brief" },
  [EVENT.summonsNote]: { text: "text" },
  [EVENT.summonsDone]: {},
  [EVENT.deedRecorded]: { summons: "entity_id", gallant: "key" },
  [EVENT.redacted]: { target: "event_id", reason: "text" },
};

/** Fields a payload may leave out; checked like the others when present. */
const OPTIONAL: Readonly<Record<string, Schema>> = {
  // A Report passed on from another scope names where it came from and whose it is
  // (ADR-022, decision 7).
  [EVENT.reportSubmitted]: { origin: "text", reporter: "key" },
  [EVENT.reportFeedback]: { note: "text" },
  // The contact a Gallant chooses to release on accepting (REQ-037).
  // The assisting Fellowship's scope, when the Gallant is its member and not the
  // Chapter's (ADR-023, decision 15). Text, so it names no participant.
  [EVENT.summonsSent]: { fellowship: "text" },
  [EVENT.summonsAccepted]: { contact: "text" },
  [EVENT.summonsDone]: { note: "text" },
};

export function isKnownType(type: string): boolean {
  return Object.hasOwn(SCHEMAS, type);
}

/** Every payload carries a random salt so a short payload cannot be guessed from its hash. */
export function payloadMatchesSchema(
  type: string,
  payload: JsonObject,
): boolean {
  const schema = SCHEMAS[type];
  if (schema === undefined || !isHex128(payload.salt)) return false;
  const required = Object.entries(schema).every(([field, kind]) =>
    CHECKS[kind](payload[field]),
  );
  return (
    required &&
    Object.entries(OPTIONAL[type] ?? {}).every(
      ([field, kind]) =>
        payload[field] === undefined || CHECKS[kind](payload[field]),
    )
  );
}

/** The keys a verified payload names in its `key` fields, by the type's schema. */
export function namedKeys(type: string, payload: JsonObject): string[] {
  return Object.entries({ ...SCHEMAS[type], ...OPTIONAL[type] })
    .filter(([, kind]) => kind === "key")
    .map(([field]) => payload[field])
    .filter((value): value is string => typeof value === "string");
}

export function readText(payload: JsonObject, field: string): string {
  const value = payload[field];
  if (typeof value !== "string") {
    throw new TypeError(
      `payload field "${field}" is not text; was the event verified?`,
    );
  }
  return value;
}
