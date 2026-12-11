// The Chronicle cells of TEST-020 (ADR-025, decisions 1 and 2): who may post in a
// Circle, who may publish its news, and who reads the Order's news. A Squire's "if
// allowed" is refused here, where no Charter allows it; chronicle.test.ts allows it.
import {
  type Action,
  EVENT,
  ORDER_SCOPE,
  type SignedEvent,
} from "@gallants/protocol";
import { entityId, makeEvent } from "@gallants/protocol/testing";
import { type Cell, HOLDERS, type Holder, label } from "./matrix.ts";

const POST_LAMPORT = 11;

function posted(h: Holder, kind: "news" | "member"): SignedEvent {
  return makeEvent({
    type: EVENT.postPublished,
    by: h.keys,
    entity: entityId(label(h, `post-${kind}`)),
    lamport: POST_LAMPORT,
    auth: h.circleGrant,
    fields: { kind, body: "Invented", media: [] },
  });
}

export const CHRONICLE_CELLS: Partial<Record<Action, Cell>> = {
  post_in_circle: (h) => [posted(h, "member")],
  publish_circle_news: (h) => [posted(h, "news")],
};

/** Reads in the Order's scope, by the visibility the Order's news carries. */
export const ORDER_READS: Partial<Record<Action, string>> = {
  read_order_content: "members",
};

/** The Order's news, by the matrix's Herald under its Order grant. */
export function orderProbe(): SignedEvent {
  const herald = HOLDERS.find((h) => h.role === "herald");
  if (herald === undefined) throw new Error("the matrix has no herald");
  return makeEvent({
    type: EVENT.postPublished,
    by: herald.keys,
    entity: entityId("matrix-order-news"),
    lamport: POST_LAMPORT,
    scope: ORDER_SCOPE,
    visibility: "members",
    auth: herald.orderGrant,
    fields: { kind: "news", body: "Invented news", media: [] },
  });
}
