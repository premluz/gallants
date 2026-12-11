// Writes to the Chronicle (ADR-025, decisions 2 to 7): posts, edits, deletions, pins,
// comments and reactions, each kept on the device and sent with the next sync.
import {
  EVENT,
  type Hex,
  type NO_REACTION,
  type PostKind,
  type Reaction,
} from "@gallants/protocol";
import { randomId } from "../account/profileEvent.ts";
import type { CircleDeps } from "../circles/circleWriter.ts";
import type {
  ChronicleView,
  CommentView,
  PostView,
  ScopeRights,
} from "../store/chronicleMessages.ts";
import { chronicleImages, type ImageDeps } from "./chronicleImages.ts";
import {
  type ChronicleWriter,
  createChronicleWriter,
  words,
} from "./chronicleWriter.ts";

export { EmptyTextError } from "./chronicleWriter.ts";

type ReactionChoice = Reaction | typeof NO_REACTION;

export interface ChronicleService {
  view(): Promise<ChronicleView>;
  /** `media` names images kept with keepImage first. */
  publish(
    rights: ScopeRights,
    kind: PostKind,
    body: string,
    media: readonly Hex[],
  ): Promise<void>;
  keepImage(bytes: Uint8Array): Promise<Hex>;
  image(name: Hex, persona: Hex): Promise<string | null>;
  edit(post: PostView, body: string): Promise<void>;
  remove(post: PostView): Promise<void>;
  pin(
    post: PostView,
    rights: ScopeRights,
    pinned: boolean,
    urgent: boolean,
  ): Promise<void>;
  comment(post: PostView, rights: ScopeRights, body: string): Promise<void>;
  editComment(
    post: PostView,
    comment: CommentView,
    body: string,
  ): Promise<void>;
  removeComment(post: PostView, comment: CommentView): Promise<void>;
  /** `comment` names the comment reacted to; without it, the post. */
  react(
    post: PostView,
    rights: ScopeRights,
    reaction: ReactionChoice,
    comment?: CommentView,
  ): Promise<void>;
}

type PostActions = Pick<
  ChronicleService,
  "publish" | "edit" | "remove" | "pin"
>;

function postActions(w: ChronicleWriter): PostActions {
  return {
    async publish({ scope, persona, postGrant, newsGrant }, kind, body, media) {
      const auth = kind === "news" ? newsGrant : postGrant;
      const what = { type: EVENT.postPublished, entity: randomId(), auth };
      const payload = { kind, body: words(body), media: [...media] };
      await w.write(persona, scope, what, payload, 0);
    },
    async edit(post, body) {
      const what = { type: EVENT.postEdited, entity: post.entity, auth: null };
      const payload = { body: words(body), media: [...post.media] };
      await w.write(post.author, post.scope, what, payload, post.lamport);
    },
    async remove(post) {
      await w.redact(post.author, post.scope, [post.event, ...post.edits]);
    },
    async pin(post, { persona, newsGrant }, pinned, urgent) {
      const what = {
        type: EVENT.postPinned,
        entity: post.entity,
        auth: newsGrant,
      };
      const payload = { pinned, urgent };
      await w.write(persona, post.scope, what, payload, post.lamport);
    },
  };
}

type ThreadActions = Pick<
  ChronicleService,
  "comment" | "editComment" | "removeComment" | "react"
>;

function threadActions(w: ChronicleWriter): ThreadActions {
  return {
    async comment(post, rights, body) {
      const auth = rights.postGrant;
      const what = { type: EVENT.commentAdded, entity: post.entity, auth };
      const payload = { body: words(body) };
      await w.write(rights.persona, post.scope, what, payload, post.lamport);
    },
    async editComment(post, comment, body) {
      const what = {
        type: EVENT.commentEdited,
        entity: post.entity,
        auth: null,
      };
      const payload = { comment: comment.id, body: words(body) };
      await w.write(comment.author, post.scope, what, payload, comment.lamport);
    },
    async removeComment(post, comment) {
      await w.redact(comment.author, post.scope, [
        comment.id,
        ...comment.edits,
      ]);
    },
    async react(post, rights, reaction, comment) {
      const auth = rights.postGrant;
      const what = { type: EVENT.reactionSet, entity: post.entity, auth };
      const target = comment === undefined ? {} : { comment: comment.id };
      const after = Math.max(post.lamport, comment?.lamport ?? 0);
      const payload = { reaction, ...target };
      await w.write(rights.persona, post.scope, what, payload, after);
    },
  };
}

export function createChronicleService(
  deps: CircleDeps & ImageDeps,
): ChronicleService {
  const w = createChronicleWriter(deps);
  return {
    async view() {
      const { named, masked } = await w.personas();
      const store = await deps.store();
      return store.chronicle([named.publicKey, masked.publicKey]);
    },
    ...postActions(w),
    ...threadActions(w),
    ...chronicleImages(deps, w),
  };
}
