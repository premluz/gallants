// The hashcash stamp a Keep asks for before it takes a Report from someone who is
// not a member (ADR-021, decision 9). SHA-256 from the audited library (ADR-016); the
// work is finding a counter, which the Keep checks with one hash.

import { type Hex, sha256Bytes } from "../crypto.ts";

/** Domain label, so a stamp can never be mistaken for another digest. */
export const INTAKE_CONTEXT = "gallants/v1/intake";

const BITS_PER_BYTE = 8;
/** `Math.clz32` counts within 32 bits; a byte fills the last eight. */
const CLZ_PADDING = 24;

export type Stamp = { salt: Hex; counter: number };

function zeroBits(digest: Uint8Array): number {
  let bits = 0;
  for (const byte of digest) {
    if (byte === 0) {
      bits += BITS_PER_BYTE;
      continue;
    }
    return bits + Math.clz32(byte) - CLZ_PADDING;
  }
  return bits;
}

function digestOf(salt: Hex, eventId: Hex, counter: number): Uint8Array {
  return sha256Bytes(`${INTAKE_CONTEXT}|${salt}|${eventId}|${counter}`);
}

/** Whether the stamp shows `bits` of work for this event under this salt. */
export function stampIsValid(
  stamp: Stamp,
  eventId: Hex,
  bits: number,
): boolean {
  return (
    Number.isSafeInteger(stamp.counter) &&
    stamp.counter >= 0 &&
    zeroBits(digestOf(stamp.salt, eventId, stamp.counter)) >= bits
  );
}

/** Does the work: about 2^bits hashes. Run it off the interface thread. */
export function workStamp(salt: Hex, eventId: Hex, bits: number): Stamp {
  for (let counter = 0; ; counter += 1) {
    if (zeroBits(digestOf(salt, eventId, counter)) >= bits) {
      return { salt, counter };
    }
  }
}
