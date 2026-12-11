// What the Chronicle reduces to (ADR-025). A deleted post or comment is a tombstone:
// its author and time stay, its words are gone with the redacted payload (decision 4).
import type { JsonObject } from "../canonical.ts";
import type { Hex } from "../crypto.ts";
import type { SignedEvent } from "../envelope.ts";
import type { NoticeAbout, PostKind, Reaction } from "./forms.ts";
import type { Standing } from "./standing.ts";

export type PostState = {
  author: Hex;
  created_at: number;
  /** What an edit, pin, comment or reaction must come after in protocol order. */
  lamport: number;
  /** The `post.published` and applied edits: what the author redacts to delete it. */
  event: string;
  edits: string[];
  /** Null once deleted: the kind went with the payload. */
  kind: PostKind | null;
  body: string | null;
  media: string[];
  edited: boolean;
  deleted: boolean;
  pinned: boolean;
  urgent: boolean;
};

export type CommentState = {
  /** The post's entity. */
  post: string;
  author: Hex;
  created_at: number;
  lamport: number;
  edits: string[];
  body: string | null;
  edited: boolean;
  deleted: boolean;
};

/** By post, then by target (the post's entity or a comment's id), then by author. */
export type ReactionsState = {
  [post: string]: { [target: string]: { [author: string]: Reaction } };
};

export type NoticeState = {
  about: NoticeAbout;
  craft: string;
  cell: string;
  count: number;
  author: Hex;
  created_at: number;
};

export type ChronicleState = {
  /** By the post's entity. */
  posts: { [entity: string]: PostState };
  /** By the id of the comment's `comment.added`. */
  comments: { [id: string]: CommentState };
  reactions: ReactionsState;
  /** By the notice's entity. */
  notices: { [entity: string]: NoticeState };
};

/** Applies one event; returns why it changed nothing, or null. */
export type Step = (
  event: SignedEvent,
  state: ChronicleState,
  standing: Standing,
) => string | null;

export function emptyChronicle(): ChronicleState {
  return { posts: {}, comments: {}, reactions: {}, notices: {} };
}

/** The image names of a verified payload. */
export function readMedia(payload: JsonObject): string[] {
  const media = payload.media;
  if (!Array.isArray(media)) {
    throw new TypeError(
      'payload field "media" is not a list; was it verified?',
    );
  }
  return media.filter((name): name is string => typeof name === "string");
}

export function readCount(payload: JsonObject, field: string): number {
  const value = payload[field];
  if (typeof value !== "number") {
    throw new TypeError(`payload field "${field}" is not a number`);
  }
  return value;
}
