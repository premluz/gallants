// What Chronicle events carry (ADR-025, decisions 2 to 8). Notices hold no free text,
// so a notice cannot carry personal data of a person in need (REQ-100).
import { isHex256 } from "../crypto.ts";
import { isCoarseCell } from "../geo/geohash.ts";
import { isSkillKey } from "../reducers/skillKey.ts";

export const POST_KINDS = ["news", "member"] as const;
export type PostKind = (typeof POST_KINDS)[number];

/** The closed set of reactions; `none` takes one's reaction back (decision 6). */
export const REACTIONS = ["thanks", "support", "celebrate", "seen"] as const;
export type Reaction = (typeof REACTIONS)[number];
export const NO_REACTION = "none";

export const NOTICE_ABOUT = ["deed", "call"] as const;
/** All a notice may carry: a field more could hold words (decision 8). */
export const NOTICE_FIELDS: readonly string[] = [
  "about",
  "craft",
  "cell",
  "count",
  "salt",
];
export type NoticeAbout = (typeof NOTICE_ABOUT)[number];

/** Images one post may cite, each by its SHA-256 (decision 2). */
export const MAX_MEDIA = 4;
/** The largest image a Keep files, after the device re-encodes it (decision 9). */
export const MAX_IMAGE_BYTES = 512 * 1024;

/** Charter fields a Steward sets to `yes` (ADR-025, consequences). */
export const SQUIRES_POST = "squires_post";
export const DEED_NOTICES = "deed_notices";
export const CHARTER_YES = "yes";

const isOneOf =
  <T extends string>(known: readonly T[]) =>
  (value: unknown): value is T =>
    known.some((item) => item === value);

export const isPostKind = isOneOf(POST_KINDS);
export const isReaction = isOneOf(REACTIONS);
export const isNoticeAbout = isOneOf(NOTICE_ABOUT);

export function isReactionValue(value: unknown): boolean {
  return value === NO_REACTION || isReaction(value);
}

export function isMedia(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length <= MAX_MEDIA &&
    new Set(value).size === value.length &&
    value.every(isHex256)
  );
}

export function isFlag(value: unknown): boolean {
  return typeof value === "boolean";
}

export function isCount(value: unknown): boolean {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

/** Payload kinds the Chronicle's schemas use, by name. */
export const CHRONICLE_CHECKS = {
  post_kind: isPostKind,
  media: isMedia,
  reaction: isReactionValue,
  flag: isFlag,
  notice_about: isNoticeAbout,
  coarse_cell: isCoarseCell,
  count: isCount,
  skill_key: isSkillKey,
} as const satisfies Readonly<Record<string, (value: unknown) => boolean>>;
export type ChronicleKind = keyof typeof CHRONICLE_CHECKS;
