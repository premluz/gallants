import { isRecord, type JsonObject } from "./canonical.ts";
import { isHex128, isHex256 } from "./crypto.ts";
import { isRole } from "./permissions.ts";

export const EVENT = {
  profileSet: "profile.set",
  skillSet: "skill.set",
  roleGranted: "role.granted",
  roleRevoked: "role.revoked",
  reportSubmitted: "report.submitted",
  reportReviewStarted: "report.review_started",
  reportInfoRequested: "report.info_requested",
  reportInfoAdded: "report.info_added",
  reportQualified: "report.qualified",
  reportMerged: "report.merged",
  reportReferred: "report.referred",
  reportRejected: "report.rejected",
  summonsSent: "summons.sent",
  summonsAccepted: "summons.accepted",
  summonsDeclined: "summons.declined",
  summonsWithdrawn: "summons.withdrawn",
  redacted: "event.redacted",
} as const;

type Kind = "text" | "key" | "event_id" | "entity_id" | "role" | "text_map";
type Schema = Readonly<Record<string, Kind>>;

const CHECKS: Readonly<Record<Kind, (value: unknown) => boolean>> = {
  text: (value) => typeof value === "string",
  key: isHex256,
  event_id: isHex256,
  entity_id: isHex128,
  role: isRole,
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
  [EVENT.reportSubmitted]: { summary: "text" },
  [EVENT.reportReviewStarted]: {},
  [EVENT.reportInfoRequested]: { question: "text" },
  [EVENT.reportInfoAdded]: { info: "text" },
  [EVENT.reportQualified]: {},
  [EVENT.reportMerged]: { into: "entity_id" },
  [EVENT.reportReferred]: { to: "text" },
  [EVENT.reportRejected]: { reason: "text" },
  [EVENT.summonsSent]: { call: "entity_id", gallant: "key" },
  [EVENT.summonsAccepted]: {},
  [EVENT.summonsDeclined]: {},
  [EVENT.summonsWithdrawn]: {},
  [EVENT.redacted]: { target: "event_id", reason: "text" },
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
  return Object.entries(schema).every(([field, kind]) =>
    CHECKS[kind](payload[field]),
  );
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
