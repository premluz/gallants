// What the Chronicle evidence run (TEST-017) plays from outside the browser, with the
// published test keys: Alda as the Order's Herald, Bran as the Chapter's Steward and
// Marshal, the Keep's log read back, and the photo a member picks.
import {
  createEvent,
  EVENT,
  type Hex,
  type JsonObject,
  type KeyPair,
  ORDER_SCOPE,
  type SignedEvent,
} from "@gallants/protocol";
import {
  ALDA,
  BRAN,
  entityId,
  ROOT,
  saltFor,
} from "@gallants/protocol/testing";
import { push } from "./circleHarness.ts";
import { grantWithStatus } from "./intakeHarness.ts";
import { chapterCell, SCOPE, wardenReads } from "./reportHarness.ts";

// Invented, like every name in the fixtures. No digits, so no contact check fires.
export const NEWS = {
  order: "Invented news from the Order: the autumn count is open",
  chapter: "Invented news from the Chapter: the hall is open on Sunday",
  old: "Invented older news from the Chapter: the spring clean went well",
} as const;
export const NOTICE = { craft: "shopping", count: 2 } as const;
const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
/** Inside the 90 days a device keeps readable offline (TEST-017). */
export const OLD_DAYS = 89;
const HERALD_LAMPORT = 3;
export const ORDER_NEWS_ENTITY = entityId("chronicle-order-news");

type Place = { scope: string; entity: Hex; visibility: string };
type What = {
  type: string;
  lamport: number;
  auth: Hex | null;
  createdAt: number;
};

/** Like `signed`, but with a time of its own: the old news must be old. */
function signedAt(
  by: KeyPair,
  where: Place,
  what: What,
  payload: JsonObject,
): SignedEvent {
  const label = `${what.type}-${where.entity}-${what.lamport}`;
  return createEvent(
    {
      type: what.type,
      scope: where.scope,
      entity: where.entity,
      auth: what.auth,
      lamport: what.lamport,
      parents: [],
      created_at: what.createdAt,
      visibility: where.visibility,
      payload: { ...payload, salt: saltFor(label) },
    },
    by.secretKey,
  );
}

export const field = (event: SignedEvent, name: string) =>
  event.payload?.[name];
export const isGrantTo = (grantee: Hex, role: string) => (event: SignedEvent) =>
  event.header.type === EVENT.roleGranted &&
  field(event, "grantee") === grantee &&
  field(event, "role") === role;
export const topOf = (events: SignedEvent[]) =>
  Math.max(...events.map((event) => event.header.lamport));

/**
 * The Order's founding key makes Alda Herald, then Alda posts its news. A Seneschal
 * cannot grant: granting needs manage_members, which only a Steward or the founding
 * key holds (the Keep refuses a self-grant as unauthorized).
 */
async function orderNews(keep: string, now: number) {
  const herald = signedAt(
    ROOT,
    {
      scope: ORDER_SCOPE,
      entity: entityId("chronicle-herald"),
      visibility: "order",
    },
    {
      type: EVENT.roleGranted,
      lamport: HERALD_LAMPORT,
      auth: null,
      createdAt: now,
    },
    { grantee: ALDA.publicKey, role: "herald" },
  );
  const news = signedAt(
    ALDA,
    { scope: ORDER_SCOPE, entity: ORDER_NEWS_ENTITY, visibility: "members" },
    {
      type: EVENT.postPublished,
      lamport: HERALD_LAMPORT + 1,
      auth: herald.id,
      createdAt: now - 2 * MINUTE_MS,
    },
    { kind: "news", body: NEWS.order, media: [] },
  );
  await push(keep, ROOT, [herald]);
  await push(keep, ALDA, [news]);
}

/** Bran, a Steward, posts the Chapter's news; one item is OLD_DAYS old. */
async function chapterNews(keep: string, now: number) {
  const events = await wardenReads(keep);
  const steward = events.find(isGrantTo(BRAN.publicKey, "steward"));
  if (steward === undefined) throw new Error("Bran holds no Steward grant");
  const top = topOf(events);
  const post = (
    label: string,
    body: string,
    lamport: number,
    createdAt: number,
  ) =>
    signedAt(
      BRAN,
      {
        scope: SCOPE,
        entity: entityId(`chronicle-${label}`),
        visibility: "circle",
      },
      { type: EVENT.postPublished, lamport, auth: steward.id, createdAt },
      { kind: "news", body, media: [] },
    );
  await push(keep, BRAN, [
    post("chapter-news", NEWS.chapter, top + 1, now - MINUTE_MS),
    post("old-news", NEWS.old, top + 2, now - OLD_DAYS * DAY_MS),
  ]);
}

/** Bran, made a Marshal, posts a Call notice: coarse place, craft and count only. */
async function callNotice(keep: string, now: number) {
  await grantWithStatus(keep, BRAN.publicKey, "marshal");
  const events = await wardenReads(keep);
  const marshal = events.find(isGrantTo(BRAN.publicKey, "marshal"));
  if (marshal === undefined) throw new Error("Bran holds no Marshal grant");
  const notice = signedAt(
    BRAN,
    {
      scope: SCOPE,
      entity: entityId("chronicle-notice"),
      visibility: "circle",
    },
    {
      type: EVENT.noticePosted,
      lamport: topOf(events) + 1,
      auth: marshal.id,
      createdAt: now,
    },
    { about: "call", ...NOTICE, cell: chapterCell() },
  );
  await push(keep, BRAN, [notice]);
}

/** The Order's news, the Chapter's news and one Call notice, all on the Keep. */
export async function seedChronicle(keep: string): Promise<void> {
  const now = Date.now();
  await orderNews(keep, now);
  await chapterNews(keep, now);
  await callNotice(keep, now);
}
