// What a flag or a removal names (ADR-028, decision 1): an event id of a post, comment,
// Quest or Muster, or a persona key for a flag on a member. The device labels it as far
// as it holds the item; a removed item has lost its words.
import { type Hex, isHex256, type ScopeState } from "@gallants/protocol";
import { nameIn } from "./chronicleView.ts";
import type { TargetKind } from "./moderationMessages.ts";

/** `author` is who a sanction for it would name: the writer, or the member flagged. */
export type Target = {
  kind: TargetKind;
  label: string | null;
  author: Hex | null;
};

function listed(state: ScopeState, target: string): Target | null {
  const { quests, musters } = state.quests;
  const quest = Object.values(quests).find((q) => q.event === target);
  if (quest !== undefined) {
    return { kind: "quest", label: quest.fields.title, author: quest.author };
  }
  const muster = Object.values(musters).find((m) => m.event === target);
  if (muster !== undefined) {
    return {
      kind: "muster",
      label: muster.fields.title,
      author: muster.author,
    };
  }
  return null;
}

export function targetOf(state: ScopeState, target: string): Target {
  const { posts, comments } = state.chronicle;
  const post = Object.values(posts).find((p) => p.event === target);
  if (post !== undefined) {
    return { kind: "post", label: post.body, author: post.author };
  }
  const comment = comments[target];
  if (comment !== undefined) {
    return { kind: "comment", label: comment.body, author: comment.author };
  }
  const item = listed(state, target);
  if (item !== null) return item;
  if (isHex256(target)) {
    return { kind: "member", label: nameIn(state, target), author: target };
  }
  return { kind: "unknown", label: null, author: null };
}
