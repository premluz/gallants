import { copiesDoNotMatter, orderDoesNotMatter } from "./properties-order.ts";
import {
  generatedEventsVerify,
  malformedEventsRejected,
  strippedEventsVerify,
  tamperedEventsRejected,
} from "./properties-signing.ts";

type Property = { test: string; name: string; run: () => unknown };

/** TEST-001 to TEST-003, in the order SPEC-017 lists them. */
export const PROPERTIES: readonly Property[] = [
  { test: "TEST-001", name: "generated", run: generatedEventsVerify },
  { test: "TEST-001", name: "tampered", run: tamperedEventsRejected },
  { test: "TEST-001", name: "malformed", run: malformedEventsRejected },
  { test: "TEST-002", name: "stripped", run: strippedEventsVerify },
  { test: "TEST-003", name: "order", run: orderDoesNotMatter },
  { test: "TEST-003", name: "copies", run: copiesDoNotMatter },
];

/**
 * Runs every property and throws on the first failure, naming it. Returns what each
 * one reported and how long it took, for the phone run's evidence.
 */
export function runProperties() {
  return PROPERTIES.map((property) => {
    const start = performance.now();
    try {
      const result = property.run();
      const ms = Math.round(performance.now() - start);
      return { test: property.test, name: property.name, result, ms };
    } catch (error) {
      // The cause goes into the message too: the phone page shows only the message.
      throw new Error(`${property.test} ${property.name} failed: ${error}`, {
        cause: error,
      });
    }
  });
}
