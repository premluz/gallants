// Parses moderation from the store worker like every other answer of the worker: a
// malformed one fails loudly.
import { isFlagReason, isHex128, isSanctionKind } from "@gallants/protocol";
import { isRecord } from "./messages.ts";
import {
  type FlagGroup,
  type FlagItem,
  type ModerationRights,
  type ModerationView,
  type RemovalItem,
  type SanctionItem,
  TARGET_KINDS,
  type TargetKind,
} from "./moderationMessages.ts";
import { fail, flag, hex, list, num, orNull, str } from "./questMessages.ts";

const choose = <T>(value: unknown, is: (v: unknown) => v is T, what: string) =>
  is(value) ? value : fail(what);
const isTargetKind = (v: unknown): v is TargetKind =>
  TARGET_KINDS.some((kind) => kind === v);
const text = (v: unknown) => str(v, "moderation text");

function parseRights(value: unknown): ModerationRights {
  if (!isRecord(value)) fail("moderation rights");
  return {
    scope: str(value.scope, "rights scope"),
    name: str(value.name, "rights name"),
    persona: hex(value.persona),
    flagsGrant: orNull(value.flagsGrant, hex),
    sanctionGrant: orNull(value.sanctionGrant, hex),
    reviewGrant: orNull(value.reviewGrant, hex),
  };
}

function parseFlag(value: unknown): FlagItem {
  if (!isRecord(value)) fail("flag");
  return {
    id: str(value.id, "flag id"),
    reason: choose(value.reason, isFlagReason, "flag reason"),
    note: orNull(value.note, text),
    createdAt: num(value.createdAt, "flag time"),
    isOpen: flag(value.isOpen, "flag open"),
    pending: flag(value.pending, "flag pending"),
  };
}

function parseGroup(value: unknown): FlagGroup {
  if (!isRecord(value)) fail("flag group");
  return {
    scope: str(value.scope, "group scope"),
    target: str(value.target, "group target"),
    kind: choose(value.kind, isTargetKind, "target kind"),
    label: orNull(value.label, text),
    author: orNull(value.author, hex),
    flags: list(value.flags, "flags").map(parseFlag),
  };
}

function parseAppeal(value: unknown): SanctionItem["appeal"] {
  if (!isRecord(value)) fail("appeal");
  return {
    text: text(value.text),
    createdAt: num(value.createdAt, "appeal time"),
    pending: flag(value.pending, "appeal pending"),
  };
}

function parseReview(value: unknown): SanctionItem["review"] {
  if (!isRecord(value)) fail("review");
  return {
    upheld: flag(value.upheld, "upheld"),
    reason: text(value.reason),
    pending: flag(value.pending, "review pending"),
  };
}

function parseSanction(value: unknown): SanctionItem {
  if (!isRecord(value)) fail("sanction");
  return {
    id: str(value.id, "sanction id"),
    scope: str(value.scope, "sanction scope"),
    entity: isHex128(value.entity) ? value.entity : fail("sanction entity"),
    member: hex(value.member),
    memberName: orNull(value.memberName, text),
    kind: choose(value.kind, isSanctionKind, "sanction kind"),
    until: orNull(value.until, (v) => num(v, "until")),
    reason: text(value.reason),
    by: hex(value.by),
    createdAt: num(value.createdAt, "sanction time"),
    pending: flag(value.pending, "sanction pending"),
    appeal: value.appeal === null ? null : parseAppeal(value.appeal),
    review: value.review === null ? null : parseReview(value.review),
    mayAppeal: flag(value.mayAppeal, "may appeal"),
    mayReview: flag(value.mayReview, "may review"),
    awaitsReviewer: flag(value.awaitsReviewer, "awaits reviewer"),
  };
}

function parseRemoval(value: unknown): RemovalItem {
  if (!isRecord(value)) fail("removal");
  return {
    scope: str(value.scope, "removal scope"),
    target: str(value.target, "removal target"),
    kind: choose(value.kind, isTargetKind, "removal kind"),
    reason: text(value.reason),
    createdAt: num(value.createdAt, "removal time"),
    pending: flag(value.pending, "removal pending"),
  };
}

export function parseModeration(value: unknown): ModerationView {
  if (!isRecord(value)) fail("moderation");
  return {
    scopes: list(value.scopes, "moderation rights").map(parseRights),
    queue: list(value.queue, "queue").map(parseGroup),
    raised: list(value.raised, "raised flags").map(parseGroup),
    sanctions: list(value.sanctions, "sanctions").map(parseSanction),
    removals: list(value.removals, "removals").map(parseRemoval),
  };
}
