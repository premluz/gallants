// The people the Circle evidence run plays from outside the browser, with the published
// test keys of the invented development Order (order.ts): Alda as its Seneschal, who
// recognizes the Circle, and Cato, a co-founding Steward on another device.
import {
  createEvent,
  EVENT,
  type Hex,
  type JsonObject,
  type KeyPair,
  membershipEntity,
  ORDER_SCOPE,
  parseEvent,
  type SignedEvent,
} from "@gallants/protocol";
import { ALDA, CATO, entityId, saltFor } from "@gallants/protocol/testing";
import { HttpTransport } from "@gallants/store";
import { parseCircleCode } from "../src/circles/circleEvents.ts";
import { orderSeed } from "./orderSeed.ts";

const VISIBILITY = { order: "order", circle: "circle" } as const;
const POLL_MS = 200;
const POLL_TRIES = 50;

export function signed(
  by: KeyPair,
  where: { scope: string; entity: Hex; visibility: string },
  what: { type: string; lamport: number; auth: Hex | null },
  payload: JsonObject,
  createdAt: number = Date.now(),
): SignedEvent {
  const label = `${what.type}-${where.entity}-${what.lamport}`;
  return createEvent(
    {
      ...what,
      scope: where.scope,
      entity: where.entity,
      parents: [],
      created_at: createdAt,
      visibility: where.visibility,
      payload: { ...payload, salt: saltFor(label) },
    },
    by.secretKey,
  );
}

export async function push(keep: string, by: KeyPair, events: SignedEvent[]) {
  const outcomes = await new HttpTransport(keep, by).push(events);
  const refused = outcomes.filter((o) => o.status === "rejected");
  if (refused.length > 0) {
    throw new Error(`the Keep refused ${JSON.stringify(refused)}`);
  }
}

/** Alda recognizes the Circle from the founder's code; returns its scope. */
export async function recognize(keep: string, code: string): Promise<string> {
  const circle = parseCircleCode(code);
  if (circle === null) throw new Error(`not a Circle code: ${code}`);
  const [seneschal] = orderSeed();
  if (seneschal === undefined)
    throw new Error("the Order seed has no Seneschal");
  const scope = `circle:${circle.foundingKey}`;
  const recognition = signed(
    ALDA,
    {
      scope: ORDER_SCOPE,
      entity: entityId(code),
      visibility: VISIBILITY.order,
    },
    { type: EVENT.circleRecognized, lamport: 3, auth: seneschal.id },
    { circle: circle.foundingKey, kind: circle.kind },
  );
  await push(keep, ALDA, [recognition]);
  return scope;
}

/** Alda recognizes the Circle from the founder's code, then Cato asks to join it. */
export async function recognizeAndAskToJoin(keep: string, code: string) {
  const scope = await recognize(keep, code);
  // Above the founding events (1 to 3), so the Steward's grants come first.
  const join = signed(
    CATO,
    {
      scope,
      entity: membershipEntity(scope, CATO.publicKey),
      visibility: VISIBILITY.circle,
    },
    { type: EVENT.membershipJoined, lamport: 4, auth: null },
    { visor: "named" },
  );
  await push(keep, CATO, [join]);
  return scope;
}

/** The Circle's log as Cato reads it; null while the Keep does not let Cato read. */
export async function catoReads(keep: string, scope: string) {
  const transport = new HttpTransport(keep, CATO);
  if (!(await transport.scopes()).includes(scope)) return null;
  const events: SignedEvent[] = [];
  for (let cursor: string | null = null; ; ) {
    const page = await transport.pull(scope, cursor);
    for (const input of page.events) {
      const event = parseEvent(input);
      if (event === null) throw new Error("the Keep served a malformed event");
      events.push(event);
    }
    if (!page.more) return events;
    cursor = page.cursor;
  }
}

/** Waits until Cato's reading of the Circle satisfies `holds`. */
export async function untilKeep(
  keep: string,
  scope: string,
  holds: (events: SignedEvent[]) => boolean,
): Promise<SignedEvent[]> {
  for (let tries = 0; tries < POLL_TRIES; tries += 1) {
    const events = await catoReads(keep, scope);
    if (events !== null && holds(events)) return events;
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  throw new Error(`the Keep never reached the expected state for ${scope}`);
}

/** Cato's vouch, citing the Gallant status the founding key gave Cato. */
export async function catoVouches(keep: string, scope: string, member: Hex) {
  const events = await untilKeep(keep, scope, () => true);
  const status = events.find(
    (e) =>
      e.header.type === EVENT.roleGranted &&
      e.payload?.grantee === CATO.publicKey &&
      e.payload?.role === "gallant",
  );
  if (status === undefined) throw new Error("Cato holds no Gallant status");
  const top = Math.max(...events.map((e) => e.header.lamport));
  const vouch = signed(
    CATO,
    {
      scope,
      entity: entityId(`vouch-${member}`),
      visibility: VISIBILITY.circle,
    },
    { type: EVENT.vouchGiven, lamport: top + 1, auth: status.id },
    { member },
  );
  await push(keep, CATO, [vouch]);
}

export const CATO_KEY = CATO.publicKey;
