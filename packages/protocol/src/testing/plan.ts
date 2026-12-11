// One generated event, before it is built and signed: references to earlier events
// are by position (TEST-003).
import { bytesToHex } from "@noble/hashes/utils.js";
import fc from "fast-check";
import type { JsonObject } from "../canonical.ts";
import type { KeyPair } from "../crypto.ts";
import { ALDA, BRAN, CATO, DARA, entityId, ROOT } from "./fixtures.ts";
import { COMMON_TYPES, payloadFor, payloadTypes } from "./payloads.ts";

const SALT_BYTES = 16;
const MAX_LAMPORT = 8;

export const ENTITIES = ["a", "b", "c"].map(entityId);

function hex(bytes: number): fc.Arbitrary<string> {
  return fc.uint8Array({ minLength: bytes, maxLength: bytes }).map(bytesToHex);
}

// Uniform choices almost never line up into an authorized chain (the root grants a
// role, its holder acts on a report), so the generators lean towards those cases.
const ACTORS = [ROOT, ALDA, ALDA, BRAN, BRAN, CATO, DARA];
export const ONE_IN = { redaction: 8, uncited: 4 };

const person = fc.constantFrom(...ACTORS);
function oneIn(n: number): fc.Arbitrary<boolean> {
  return fc.nat(n - 1).map((roll) => roll === 0);
}
const entity = fc.constantFrom(...ENTITIES);

/** What one generated event should be; references to earlier events are by position. */
export type Plan = {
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

export const plan: fc.Arbitrary<Plan> = fc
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
