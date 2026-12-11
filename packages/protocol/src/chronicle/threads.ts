// Comments and reactions on a post (ADR-025, decisions 5 and 6). Both sit on the
// post's entity, so a deleted comment keeps its place as a tombstone.
import { readText } from "../schemas.ts";
import { isReaction, NO_REACTION } from "./forms.ts";
import type { Step } from "./state.ts";

export const comment: Step = (event, state, standing) => {
  const { entity, author, created_at, lamport } = event.header;
  if (!Object.hasOwn(state.posts, entity)) return "no_post";
  if (!standing.mayPost(event)) return "unauthorized";
  const body = event.payload === null ? null : readText(event.payload, "body");
  state.comments[event.id] = {
    post: entity,
    author,
    created_at,
    lamport,
    edits: [],
    body,
    edited: false,
    deleted: body === null,
  };
  return null;
};

/** Only the author edits; the last edit in protocol order wins. */
export const editComment: Step = (event, state) => {
  if (event.payload === null) return null;
  const target = state.comments[readText(event.payload, "comment")];
  if (target === undefined || target.post !== event.header.entity) {
    return "no_comment";
  }
  if (target.author !== event.header.author) return "unauthorized";
  if (target.deleted) return "deleted";
  target.body = readText(event.payload, "body");
  target.edited = true;
  target.edits.push(event.id);
  return null;
};

/** Each member's last reaction to a target in protocol order holds; `none` clears it. */
export const react: Step = (event, state, standing) => {
  const { entity, author } = event.header;
  if (event.payload === null) return null;
  if (!Object.hasOwn(state.posts, entity)) return "no_post";
  if (!standing.mayReact(event)) return "unauthorized";
  const named = event.payload.comment;
  const target = typeof named === "string" ? named : entity;
  if (target !== entity && state.comments[target]?.post !== entity) {
    return "no_comment";
  }
  const reaction = readText(event.payload, "reaction");
  const onPost = state.reactions[entity] ?? {};
  const onTarget = onPost[target] ?? {};
  if (reaction === NO_REACTION) delete onTarget[author];
  else if (isReaction(reaction)) onTarget[author] = reaction;
  else return "malformed";
  onPost[target] = onTarget;
  state.reactions[entity] = onPost;
  return null;
};
