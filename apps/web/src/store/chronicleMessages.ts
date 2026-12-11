// The Chronicle as the store worker sends it (ADR-025), parsed like every other answer
// of the worker: a malformed one fails loudly.
import {
  type Hex,
  isHex128,
  isHex256,
  isNoticeAbout,
  isPostKind,
  isReaction,
  type NoticeAbout,
  type PostKind,
  type Reaction,
} from "@gallants/protocol";
import { isRecord } from "./messages.ts";

export type ReactionTally = {
  reaction: Reaction;
  count: number;
  isMine: boolean;
};

type Written = {
  author: Hex;
  /** From the author's card in that Circle; null in the Order or before a card. */
  name: string | null;
  isMine: boolean;
  /** Null once deleted. */
  body: string | null;
  createdAt: number;
  lamport: number;
  edited: boolean;
  deleted: boolean;
  /** What the author redacts, with the publishing event, to delete it. */
  edits: string[];
  reactions: ReactionTally[];
};

export type CommentView = Written & { id: Hex };

export type PostView = Written & {
  scope: string;
  entity: Hex;
  event: Hex;
  kind: PostKind | null;
  media: Hex[];
  pinned: boolean;
  urgent: boolean;
  comments: CommentView[];
};

export type NoticeView = {
  scope: string;
  entity: Hex;
  about: NoticeAbout;
  craft: string;
  cell: string;
  count: number;
  createdAt: number;
};

/** What this device's persona in a scope may do there, by the same table (REQ-120). */
export type ScopeRights = {
  scope: string;
  /** The Circle's name; empty for the Order. */
  name: string;
  persona: Hex;
  mayPost: boolean;
  mayPublish: boolean;
  mayReact: boolean;
  /** The held grants that let the persona post and publish there; null where none is needed or held. */
  postGrant: Hex | null;
  newsGrant: Hex | null;
};

export type ChronicleView = {
  /** Pinned first, then newest first (ADR-025, decision 10). */
  posts: PostView[];
  notices: NoticeView[];
  scopes: ScopeRights[];
};

function fail(what: string): never {
  throw new Error(`store client: the worker sent a malformed ${what}`);
}

const flag = (value: unknown, what: string): boolean =>
  typeof value === "boolean" ? value : fail(what);
const num = (value: unknown, what: string): number =>
  typeof value === "number" ? value : fail(what);
const str = (value: unknown, what: string): string =>
  typeof value === "string" ? value : fail(what);
const hex = (value: unknown, what: string): Hex =>
  isHex256(value) ? value : fail(what);
const list = (value: unknown, what: string): unknown[] =>
  Array.isArray(value) ? value : fail(what);
const hexOrNull = (value: unknown, what: string): Hex | null =>
  value === null ? null : hex(value, what);
const textOrNull = (value: unknown, what: string): string | null =>
  value === null ? null : str(value, what);

function parseTally(value: unknown): ReactionTally {
  if (!isRecord(value) || !isReaction(value.reaction)) fail("reaction");
  return {
    reaction: value.reaction,
    count: num(value.count, "reaction count"),
    isMine: flag(value.isMine, "reaction"),
  };
}

function parseWritten(value: Record<string, unknown>, what: string): Written {
  return {
    author: hex(value.author, `${what} author`),
    name: textOrNull(value.name, `${what} name`),
    isMine: flag(value.isMine, what),
    body: textOrNull(value.body, `${what} body`),
    createdAt: num(value.createdAt, `${what} time`),
    lamport: num(value.lamport, `${what} clock`),
    edited: flag(value.edited, what),
    deleted: flag(value.deleted, what),
    edits: list(value.edits, `${what} edits`).map((id) => hex(id, "edit")),
    reactions: list(value.reactions, `${what} reactions`).map(parseTally),
  };
}

function parseComment(value: unknown): CommentView {
  if (!isRecord(value)) fail("comment");
  return { ...parseWritten(value, "comment"), id: hex(value.id, "comment id") };
}

function parsePost(value: unknown): PostView {
  if (!isRecord(value) || !isHex128(value.entity)) fail("post");
  const { kind } = value;
  if (kind !== null && !isPostKind(kind)) fail("post kind");
  return {
    ...parseWritten(value, "post"),
    scope: str(value.scope, "post scope"),
    entity: value.entity,
    event: hex(value.event, "post event"),
    kind,
    media: list(value.media, "post images").map((name) => hex(name, "image")),
    pinned: flag(value.pinned, "post pin"),
    urgent: flag(value.urgent, "post urgency"),
    comments: list(value.comments, "comments").map(parseComment),
  };
}

function parseNotice(value: unknown): NoticeView {
  if (!isRecord(value) || !isHex128(value.entity)) fail("notice");
  if (!isNoticeAbout(value.about)) fail("notice kind");
  return {
    scope: str(value.scope, "notice scope"),
    entity: value.entity,
    about: value.about,
    craft: str(value.craft, "notice craft"),
    cell: str(value.cell, "notice cell"),
    count: num(value.count, "notice count"),
    createdAt: num(value.createdAt, "notice time"),
  };
}

function parseRights(value: unknown): ScopeRights {
  if (!isRecord(value)) fail("scope rights");
  return {
    scope: str(value.scope, "rights scope"),
    name: str(value.name, "rights name"),
    persona: hex(value.persona, "rights persona"),
    mayPost: flag(value.mayPost, "rights"),
    mayPublish: flag(value.mayPublish, "rights"),
    mayReact: flag(value.mayReact, "rights"),
    postGrant: hexOrNull(value.postGrant, "rights grant"),
    newsGrant: hexOrNull(value.newsGrant, "rights grant"),
  };
}

export function parseChronicle(value: unknown): ChronicleView {
  if (!isRecord(value)) fail("Chronicle");
  return {
    posts: list(value.posts, "posts").map(parsePost),
    notices: list(value.notices, "notices").map(parseNotice),
    scopes: list(value.scopes, "scopes").map(parseRights),
  };
}
