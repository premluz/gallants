// Builds the Chronicle a device shows from the Order's and its Circles' reduced state
// (ADR-025, decisions 10 and 11): no ranking, pinned first, then newest first. The
// actions it offers come from chronicleRights.ts.
import {
  type CommentState,
  type Hex,
  ORDER_SCOPE,
  type PostState,
  REACTIONS,
  type ScopeState,
} from "@gallants/protocol";
import { ALIAS_FIELD, NAME_FIELD } from "../account/profileFields.ts";
import type {
  ChronicleView,
  CommentView,
  NoticeView,
  PostView,
  ReactionTally,
} from "./chronicleMessages.ts";
import { circleRights, type Joined, orderRights } from "./chronicleRights.ts";
import type { CircleSource } from "./circleView.ts";

/** The Circles each persona asked to join and is now a member of. */
export function membersOf(
  source: CircleSource,
  personas: readonly Hex[],
  circlesOf: (persona: Hex) => readonly string[],
): Joined[] {
  return personas.flatMap((persona) =>
    circlesOf(persona)
      .filter((scope) => source.readers(scope).isMember(persona))
      .map((scope) => ({ scope, persona })),
  );
}

type Mine = ReadonlySet<string>;

function tallies(
  byAuthor: { readonly [author: string]: string } | undefined,
  mine: Mine,
): ReactionTally[] {
  const given = Object.entries(byAuthor ?? {});
  return REACTIONS.map((reaction) => {
    const authors = given.filter(([, r]) => r === reaction).map(([a]) => a);
    const isMine = authors.some((author) => mine.has(author));
    return { reaction, count: authors.length, isMine };
  }).filter((tally) => tally.count > 0);
}

export function nameIn(state: ScopeState, author: Hex): string | null {
  const fields = state.cards[author]?.fields;
  return fields?.[NAME_FIELD] ?? fields?.[ALIAS_FIELD] ?? null;
}

function written(
  state: ScopeState,
  item: PostState | CommentState,
  mine: Mine,
) {
  const { author, body, created_at, lamport, edited, deleted, edits } = item;
  const name = nameIn(state, author);
  const isMine = mine.has(author);
  const common = { author, name, isMine, body, lamport, edited, deleted };
  return { ...common, edits: [...edits], createdAt: created_at };
}

function postsIn(scope: string, state: ScopeState, mine: Mine): PostView[] {
  const { posts, comments, reactions } = state.chronicle;
  return Object.entries(posts).map(([entity, post]) => {
    const onPost = reactions[entity] ?? {};
    const thread: CommentView[] = Object.entries(comments)
      .filter(([, comment]) => comment.post === entity)
      .map(([id, comment]) => ({
        ...written(state, comment, mine),
        id,
        reactions: tallies(onPost[id], mine),
      }))
      .sort((a, b) => a.lamport - b.lamport || a.id.localeCompare(b.id));
    const { kind, media, pinned, urgent, event } = post;
    return {
      ...written(state, post, mine),
      scope,
      entity,
      event,
      kind,
      media: [...media],
      pinned,
      urgent,
      comments: thread,
      reactions: tallies(onPost[entity], mine),
    };
  });
}

function noticesIn(scope: string, state: ScopeState): NoticeView[] {
  return Object.entries(state.chronicle.notices).map(([entity, notice]) => {
    const { about, craft, cell, count, created_at } = notice;
    return { scope, entity, about, craft, cell, count, createdAt: created_at };
  });
}

const newestFirst = (a: PostView, b: PostView) =>
  Number(b.pinned) - Number(a.pinned) ||
  b.createdAt - a.createdAt ||
  a.entity.localeCompare(b.entity);

/** `joined` lists each Circle once, with the persona that is a member there. */
export function chronicleView(
  source: CircleSource,
  joined: readonly Joined[],
  personas: readonly Hex[],
): ChronicleView {
  const mine: Mine = new Set(personas);
  const order = orderRights(source, joined, personas);
  const circles = joined.map((circle) => circleRights(source, circle));
  const scopes = order === null ? circles : [order, ...circles];
  const states = [
    { scope: ORDER_SCOPE, state: source.order() },
    ...joined.map(({ scope }) => ({ scope, state: source.state(scope) })),
  ];
  return {
    posts: states
      .flatMap(({ scope, state }) => postsIn(scope, state, mine))
      .sort(newestFirst),
    notices: states.flatMap(({ scope, state }) => noticesIn(scope, state)),
    scopes,
  };
}
