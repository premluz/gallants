// Posts, their edits and pins, and Marshals' notices (ADR-025, decisions 2 to 4, 7, 8).
import type { SignedEvent } from "../envelope.ts";
import { ORDER_SCOPE } from "../reducers/skills.ts";
import { readText } from "../schemas.ts";
import { isNoticeAbout, isPostKind, NOTICE_FIELDS } from "./forms.ts";
import type { Standing } from "./standing.ts";
import { readCount, readMedia, type Step } from "./state.ts";

// A deleted post kept no kind, so it stands if its author could have posted either.
function couldHavePosted(event: SignedEvent, standing: Standing): boolean {
  const inCircle = event.header.scope !== ORDER_SCOPE;
  return (
    standing.mayPublishNews(event) || (inCircle && standing.mayPost(event))
  );
}

export const publish: Step = (event, state, standing) => {
  const { entity, author, created_at, scope, lamport } = event.header;
  if (Object.hasOwn(state.posts, entity)) return "post_exists";
  const shown = { edited: false, pinned: false, urgent: false };
  const { payload } = event;
  if (payload === null) {
    if (!couldHavePosted(event, standing)) return "unauthorized";
    const gone = { kind: null, body: null, media: [], deleted: true };
    const ids = { event: event.id, edits: [] };
    state.posts[entity] = {
      author,
      created_at,
      lamport,
      ...ids,
      ...shown,
      ...gone,
    };
    return null;
  }
  const kind = readText(payload, "kind");
  if (!isPostKind(kind)) return "malformed";
  if (kind === "member" && scope === ORDER_SCOPE) return "member_post_in_order";
  const allowed =
    kind === "news" ? standing.mayPublishNews(event) : standing.mayPost(event);
  if (!allowed) return "unauthorized";
  const body = readText(payload, "body");
  const media = readMedia(payload);
  state.posts[entity] = {
    author,
    lamport,
    event: event.id,
    edits: [],
    created_at,
    kind,
    body,
    media,
    deleted: false,
    ...shown,
  };
  return null;
};

/** Only the author edits; the last edit in protocol order wins (decision 3). */
export const edit: Step = (event, state) => {
  if (event.payload === null) return null;
  const post = state.posts[event.header.entity];
  if (post === undefined) return "no_post";
  if (post.author !== event.header.author) return "unauthorized";
  if (post.deleted) return "deleted";
  post.body = readText(event.payload, "body");
  post.media = readMedia(event.payload);
  post.edited = true;
  post.edits.push(event.id);
  return null;
};

export const pin: Step = (event, state, standing) => {
  if (event.payload === null) return null;
  const post = state.posts[event.header.entity];
  if (post === undefined) return "no_post";
  if (post.deleted) return "deleted";
  if (!standing.mayPublishNews(event)) return "unauthorized";
  post.pinned = event.payload.pinned === true;
  post.urgent = event.payload.urgent === true;
  return null;
};

/** A redacted notice is gone: it has no words to leave a tombstone for. */
export const notice: Step = (event, state, standing) => {
  const { entity, author, created_at } = event.header;
  if (event.payload === null) return null;
  if (Object.hasOwn(state.notices, entity)) return "notice_exists";
  const about = readText(event.payload, "about");
  const extra = Object.keys(event.payload).some(
    (field) => !NOTICE_FIELDS.includes(field),
  );
  if (extra || !isNoticeAbout(about)) return "malformed";
  if (!standing.mayNotice(event)) return "unauthorized";
  if (about === "deed" && !standing.deedNoticesOn()) return "notices_off";
  state.notices[entity] = {
    about,
    craft: readText(event.payload, "craft"),
    cell: readText(event.payload, "cell"),
    count: readCount(event.payload, "count"),
    author,
    created_at,
  };
  return null;
};
