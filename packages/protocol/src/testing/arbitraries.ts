import fc from "fast-check";
import type { SignedEvent } from "../envelope.ts";
import { createEvent } from "../envelope.ts";
import { EVENT } from "../schemas.ts";
import {
  entityForStep,
  grantToCite,
  lamportAfter,
  pickFrom,
  scopeForStep,
  startingFacts,
} from "./circleSteps.ts";
import { PEOPLE } from "./fixtures.ts";
import { founding } from "./founding.ts";
import { ONE_IN, type Plan, plan } from "./plan.ts";

const MIN_EVENTS = 10;
const MAX_EVENTS = 40;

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
