// What flag, removal and sanction events carry and the audience each must carry
// (ADR-028, decisions 1 to 6).
import { isHex256 } from "../crypto.ts";
import { EVENT } from "../events.ts";

export const FLAG_REASONS = ["harm", "spam", "privacy", "other"] as const;
export type FlagReason = (typeof FLAG_REASONS)[number];

export const SANCTION_KINDS = ["warning", "suspension", "expulsion"] as const;
export type SanctionKind = (typeof SANCTION_KINDS)[number];

/** Flags one outcome may close; the queue groups them by target, so a few suffice. */
export const MAX_FLAGS_PER_OUTCOME = 100;

/** The flagged member never learns who flagged them (decision 1). */
export const FLAG_AUDIENCE = "role:warden+role:steward";
/** The sanctioned member reads the sanction and its review (decision 4). */
export const SANCTION_AUDIENCE = "role:warden+role:steward+participants";
/** An appeal goes to Stewards; the member reads it as a participant (decision 6). */
export const APPEAL_AUDIENCE = "role:steward+participants";
/** The Circle sees that an item was removed and why (decision 3). */
export const REMOVAL_AUDIENCE = "circle";

export const MODERATION_AUDIENCES: Readonly<Record<string, string>> = {
  [EVENT.flagRaised]: FLAG_AUDIENCE,
  [EVENT.flagDismissed]: FLAG_AUDIENCE,
  [EVENT.contentRemoved]: REMOVAL_AUDIENCE,
  [EVENT.sanctionImposed]: SANCTION_AUDIENCE,
  [EVENT.sanctionAppealed]: APPEAL_AUDIENCE,
  [EVENT.sanctionReviewed]: SANCTION_AUDIENCE,
};

export function isFlagReason(value: unknown): value is FlagReason {
  return FLAG_REASONS.some((reason) => reason === value);
}

export function isSanctionKind(value: unknown): value is SanctionKind {
  return SANCTION_KINDS.some((kind) => kind === value);
}

function isFlagIds(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length <= MAX_FLAGS_PER_OUTCOME &&
    new Set(value).size === value.length &&
    value.every(isHex256)
  );
}

/**
 * Payload kinds the moderation schemas add. A flag's `target` is an event id or a
 * persona key; it is not a `key` field, so a flagged member is never a participant.
 */
export const MODERATION_CHECKS = {
  flag_reason: isFlagReason,
  sanction_kind: isSanctionKind,
  flag_ids: isFlagIds,
  target: isHex256,
} as const satisfies Readonly<Record<string, (value: unknown) => boolean>>;
export type ModerationKind = keyof typeof MODERATION_CHECKS;

type Field = ModerationKind | "text" | "key" | "event_id" | "time" | "flag";
type Schemas = Readonly<Record<string, Readonly<Record<string, Field>>>>;

export const MODERATION_SCHEMAS: Schemas = {
  [EVENT.flagRaised]: { target: "target", reason: "flag_reason" },
  [EVENT.flagDismissed]: { flags: "flag_ids", reason: "text" },
  [EVENT.contentRemoved]: {
    target: "event_id",
    reason: "text",
    flags: "flag_ids",
  },
  [EVENT.sanctionImposed]: {
    member: "key",
    kind: "sanction_kind",
    reason: "text",
    flags: "flag_ids",
  },
  [EVENT.sanctionAppealed]: { sanction: "event_id", text: "text" },
  [EVENT.sanctionReviewed]: {
    sanction: "event_id",
    upheld: "flag",
    reason: "text",
  },
};

export const MODERATION_OPTIONAL: Schemas = {
  [EVENT.flagRaised]: { note: "text" },
  // Required of a suspension by the sanction rules, in UTC milliseconds.
  [EVENT.sanctionImposed]: { until: "time" },
};
