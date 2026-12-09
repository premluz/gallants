import { describe, expect, test } from "vitest";
import type { SignedEvent } from "./envelope.ts";
import { ORDER_SCOPE } from "./reducers/skills.ts";
import { EVENT } from "./schemas.ts";
import { charter, grantRole, joinAs, revoke } from "./testing/circleEvents.ts";
import {
  ALDA,
  BRAN,
  CATO,
  CIRCLE,
  DARA,
  EDDA,
  type EventSpec,
  entityId,
  makeEvent,
  qualified,
  ROOT,
} from "./testing/fixtures.ts";
import { canRead, participantsOf, scopeReaders } from "./visibility.ts";

const catoMarshal = grantRole(ROOT, CATO, "marshal", 3);
const log = [
  charter(ROOT, { join: "open" }, 1),
  joinAs(DARA, "named", 2),
  ...qualified(ALDA, CATO),
  grantRole(ROOT, ALDA, "marshal", 3),
  // A masked visor keeps Bran's Marshal grant from working (ADR-020, decision 8).
  joinAs(BRAN, "masked", 2),
  grantRole(ROOT, BRAN, "marshal", 3),
  catoMarshal,
  revoke(ROOT, catoMarshal, 4),
];
const readers = scopeReaders(log, CIRCLE, ROOT.publicKey);
const none = new Set<string>();

function post(visibility: string, by = DARA, scope = CIRCLE): SignedEvent {
  const spec: EventSpec = {
    type: EVENT.reportSubmitted,
    by,
    entity: entityId(`post-${visibility}`),
    lamport: 5,
    scope,
    visibility,
    fields: { summary: "Invented request" },
  };
  return makeEvent(spec);
}

const readersOf = (event: SignedEvent, named: ReadonlySet<string> = none) =>
  [ALDA, BRAN, CATO, DARA, EDDA]
    .filter((person) => canRead(event, person.publicKey, readers, named))
    .map((person) => person.publicKey);

describe("who reads an event (ADR-020, decision 9)", () => {
  test("circle: members and the author only", () => {
    // Alda and Cato joined before the Charter opened the door, so they only asked.
    expect(readersOf(post("circle", EDDA))).toEqual([
      BRAN.publicKey,
      DARA.publicKey,
      EDDA.publicKey,
    ]);
  });

  test("role: only a holder whose grant stands, works and was not revoked", () => {
    expect(readersOf(post("role:marshal"))).toEqual([
      ALDA.publicKey,
      DARA.publicKey,
    ]);
  });

  test("participants: the personas the entity names", () => {
    const summons = makeEvent({
      type: EVENT.summonsSent,
      by: ALDA,
      entity: entityId("summons"),
      lamport: 5,
      visibility: "participants",
      fields: { call: entityId("call"), gallant: BRAN.publicKey },
    });
    expect(readersOf(summons, participantsOf([summons]))).toEqual([
      ALDA.publicKey,
      BRAN.publicKey,
    ]);
  });

  test("order and public reach everyone; an unknown role only the author", () => {
    const everyone = [ALDA, BRAN, CATO, DARA, EDDA].map((p) => p.publicKey);
    expect(readersOf(post("order"))).toEqual(everyone);
    expect(readersOf(post("public"))).toEqual(everyone);
    expect(readersOf(post("role:nobody"))).toEqual([DARA.publicKey]);
    expect(readersOf(post("circle", DARA, ORDER_SCOPE))).toEqual(everyone);
  });
});
