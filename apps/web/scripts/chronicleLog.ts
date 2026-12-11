// Reading the Keep back in the Chronicle evidence run (TEST-017): the logs as Bran is
// served them, and the events the run expects to find in them.
import {
  EVENT,
  type Hex,
  ORDER_SCOPE,
  parseEvent,
  type SignedEvent,
} from "@gallants/protocol";
import { BRAN } from "@gallants/protocol/testing";
import { HttpTransport } from "@gallants/store";
import { field, ORDER_NEWS_ENTITY } from "./chronicleHarness.ts";

const POLL_MS = 200;
const POLL_TRIES = 50;

/** The Order's log as Bran, a member of a recognized Circle, is served it. */
export async function orderReads(keep: string): Promise<SignedEvent[]> {
  const transport = new HttpTransport(keep, BRAN);
  const events: SignedEvent[] = [];
  for (let cursor: string | null = null; ; ) {
    const page = await transport.pull(ORDER_SCOPE, cursor);
    for (const input of page.events) {
      const event = parseEvent(input);
      if (event === null) throw new Error("the Keep served a malformed event");
      events.push(event);
    }
    if (!page.more) return events;
    cursor = page.cursor;
  }
}

/** Waits until a log, read again each time, satisfies `holds`. */
export async function untilLog(
  read: () => Promise<SignedEvent[]>,
  holds: (events: SignedEvent[]) => boolean,
): Promise<SignedEvent[]> {
  for (let tries = 0; tries < POLL_TRIES; tries += 1) {
    const events = await read();
    if (holds(events)) return events;
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  throw new Error("the Keep never reached the expected Chronicle state");
}

export const publishedWith = (body: string) => (event: SignedEvent) =>
  event.header.type === EVENT.postPublished && field(event, "body") === body;

export const mediaOf = (event: SignedEvent): Hex[] => {
  const media = field(event, "media");
  if (!Array.isArray(media)) return [];
  return media.filter((name): name is Hex => typeof name === "string");
};

export const isEditTo = (entity: Hex, body: string) => (event: SignedEvent) =>
  event.header.type === EVENT.postEdited &&
  event.header.entity === entity &&
  field(event, "body") === body;

export const isThanksToOrderNews = (event: SignedEvent) =>
  event.header.type === EVENT.reactionSet &&
  event.header.entity === ORDER_NEWS_ENTITY &&
  field(event, "reaction") === "thanks";

export const isRedactionOf = (target: Hex) => (event: SignedEvent) =>
  event.header.type === EVENT.redacted && field(event, "target") === target;

export const isNotice = (event: SignedEvent) =>
  event.header.type === EVENT.noticePosted;

/** The fields a notice holds, which must be only what the protocol allows. */
export const fieldsOf = (event: SignedEvent): string[] =>
  Object.keys(event.payload ?? {}).sort();
