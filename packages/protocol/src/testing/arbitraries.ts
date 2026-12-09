import { bytesToHex } from "@noble/hashes/utils.js";
import fc from "fast-check";
import type { JsonObject } from "../canonical.ts";
import type { KeyPair } from "../crypto.ts";
import { createEvent, type SignedEvent } from "../envelope.ts";
import { EVENT } from "../schemas.ts";
import { entityForStep, scopeForStep, startingFacts } from "./circleSteps.ts";
import {
  ALDA,
  BRAN,
  CATO,
  DARA,
  entityId,
  PEOPLE,
  ROOT,
  reportFields,
} from "./fixtures.ts";
import { payloadFor, payloadTypes } from "./payloads.ts";

const SALT_BYTES = 16;
const MAX_LAMPORT = 8;
const MIN_EVENTS = 10;
const MAX_EVENTS = 40;
const LAMPORT_DISORDER = 5;

const ENTITIES = ["a", "b", "c"].map(entityId);

function hex(bytes: number): fc.Arbitrary<string> {
  return fc.uint8Array({ minLength: bytes, maxLength: bytes }).map(bytesToHex);
}

// Uniform choices almost never line up into an authorized chain (the root grants a
// role, its holder acts on a report), so the generators lean towards those cases.
const ACTORS = [ROOT, ALDA, ALDA, BRAN, BRAN, CATO, DARA];
const COMMON_TYPES = [
  EVENT.roleGranted,
  EVENT.roleGranted,
  EVENT.roleGranted,
  EVENT.reportSubmitted,
  EVENT.reportSubmitted,
  EVENT.reportSubmitted,
  EVENT.reportReviewStarted,
  EVENT.reportReviewStarted,
  EVENT.reportQualified,
  EVENT.reportQualified,
  EVENT.reportRejected,
  EVENT.reportInfoAdded,
  EVENT.reportWithdrawn,
  EVENT.roleRevoked,
  EVENT.summonsSent,
  EVENT.summonsAccepted,
  EVENT.skillSet,
  EVENT.membershipJoined,
  EVENT.membershipJoined,
  EVENT.vouchGiven,
  EVENT.vouchGiven,
];
const ONE_IN = { redaction: 8, uncited: 4 };

const person = fc.constantFrom(...ACTORS);
function oneIn(n: number): fc.Arbitrary<boolean> {
  return fc.nat(n - 1).map((roll) => roll === 0);
}
const entity = fc.constantFrom(...ENTITIES);

/** What one generated event should be; references to earlier events are by position. */
type Plan = {
  type: string;
  payload: JsonObject;
  by: KeyPair;
  entity: string;
  lamport: number;
  salt: string;
  ownScope: boolean;
  citesGrant: boolean;
  redactsEarlier: boolean;
  pick: number;
};

const plan: fc.Arbitrary<Plan> = fc
  .constantFrom(...COMMON_TYPES, ...payloadTypes)
  .chain((type) =>
    fc.record({
      type: fc.constant(type),
      payload: payloadFor(type, person, entity),
      by: person,
      entity,
      lamport: fc.integer({ min: 1, max: MAX_LAMPORT }),
      salt: hex(SALT_BYTES),
      ownScope: fc.boolean(),
      citesGrant: oneIn(ONE_IN.uncited).map((uncited) => !uncited),
      redactsEarlier: oneIn(ONE_IN.redaction),
      pick: fc.nat(),
    }),
  );

function pickFrom<T>(items: readonly T[], pick: number): T | undefined {
  return items[pick % Math.max(items.length, 1)];
}

// Prefers a grant made to the acting persona, so that chains of authority form.
function grantToCite(
  step: Plan,
  by: KeyPair,
  earlier: readonly SignedEvent[],
): SignedEvent | undefined {
  if (!step.citesGrant) return undefined;
  const grants = earlier.filter((e) => e.header.type === EVENT.roleGranted);
  // Gallant status is held, seldom cited: the working role is what an action needs.
  const own = grants.filter(
    (e) => e.payload?.grantee === by.publicKey && e.payload.role !== "gallant",
  );
  return pickFrom(own.length > 0 ? own : grants, step.pick);
}

// Usually after the cited grant, as an honest device would be; sometimes not.
function lamportAfter(step: Plan, cited: SignedEvent | undefined): number {
  if (cited === undefined || step.pick % LAMPORT_DISORDER === 0) {
    return step.lamport;
  }
  return Math.max(step.lamport, cited.header.lamport + 1);
}

function build(step: Plan, earlier: readonly SignedEvent[]): SignedEvent {
  const target = step.redactsEarlier ? pickFrom(earlier, step.pick) : undefined;
  const by =
    PEOPLE.find((key) => key.publicKey === target?.header.author) ?? step.by;
  const cited = grantToCite(step, by, earlier);
  const scope = scopeForStep(step, by, target?.header.scope);
  return createEvent(
    {
      type: target === undefined ? step.type : EVENT.redacted,
      scope,
      entity:
        target === undefined
          ? entityForStep(step, by, scope, step.pick % ONE_IN.uncited === 0)
          : step.entity,
      auth: cited?.id ?? null,
      lamport: lamportAfter(step, cited),
      parents: [],
      created_at: 0,
      visibility: "circle",
      payload:
        target === undefined
          ? { ...step.payload, salt: step.salt }
          : { target: target.id, reason: "", salt: step.salt },
    },
    by.secretKey,
  );
}

/** One valid signed event of any known type except a redaction. */
export const anyEvent: fc.Arbitrary<SignedEvent> = plan.map((step) =>
  build({ ...step, redactsEarlier: false }, []),
);

function forced(type: string, by: KeyPair, payload: JsonObject) {
  return plan.map((step) => ({
    ...step,
    type,
    by,
    payload,
    citesGrant: true,
    redactsEarlier: false,
  }));
}

function grantOf(role: string, by: KeyPair, to: KeyPair) {
  return forced(EVENT.roleGranted, by, { grantee: to.publicKey, role });
}

// A working Circle to begin from: without it, random events seldom build one.
const founding = fc.tuple(
  grantOf("steward", ROOT, ALDA),
  grantOf("warden", ALDA, BRAN),
  grantOf("marshal", ALDA, CATO),
  forced(EVENT.reportSubmitted, DARA, reportFields("Invented")),
  forced(EVENT.reportReviewStarted, BRAN, {}),
  forced(EVENT.reportWithdrawn, DARA, {}),
  forced(EVENT.summonsSent, CATO, {
    call: entityId("call"),
    gallant: ALDA.publicKey,
  }),
  grantOf("seneschal", ROOT, DARA),
  forced(EVENT.skillSet, DARA, { skill: "carpentry", fields: { label: "" } }),
  forced(EVENT.charterSet, ROOT, { fields: { join: "open" } }),
  forced(EVENT.circleRecognized, DARA, {
    circle: ROOT.publicKey,
    kind: "chapter",
  }),
);

/**
 * A set of valid events that interact: few entities, few authors, colliding lamport
 * values, grants cited as authority, revocations and redactions of earlier events.
 */
export const eventSet: fc.Arbitrary<SignedEvent[]> = fc
  .tuple(
    founding,
    fc.array(plan, { minLength: MIN_EVENTS, maxLength: MAX_EVENTS }),
  )
  .map(([first, rest]) => {
    const events: SignedEvent[] = startingFacts();
    for (const step of [...first, ...rest]) events.push(build(step, events));
    return events;
  });

export function shuffled<T>(items: readonly T[]): fc.Arbitrary<T[]> {
  return fc.shuffledSubarray([...items], { minLength: items.length });
}
