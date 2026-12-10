import { type Hex, type Stamp, stampIsValid } from "@gallants/protocol";

export const CHALLENGE = {
  saltBytes: 16,
  ttlMs: 10 * 60_000,
  /** Salts held at once; past it the Keep stops issuing until some expire. */
  maxOutstanding: 10_000,
} as const;

export type Challenge = { salt: Hex; bits: number; expires: number };
export type StampRefusal = "stamp_unknown" | "stamp_invalid";

const HEX_RADIX = 16;
const HEX_DIGITS = 2;

function randomSalt(): Hex {
  const bytes = crypto.getRandomValues(new Uint8Array(CHALLENGE.saltBytes));
  return Array.from(bytes, (byte) =>
    byte.toString(HEX_RADIX).padStart(HEX_DIGITS, "0"),
  ).join("");
}

/**
 * Salts for hashcash stamps (ADR-021, decision 9), in memory like sessions: a restart
 * drops them and a device asks again. Each salt is spent by the first stamp that
 * names it, valid or not, so a stamp can never be replayed.
 */
export class Challenges {
  private readonly issued = new Map<Hex, { bits: number; expires: number }>();
  private readonly now: () => number;
  private readonly bits: number;

  constructor(now: () => number, bits: number) {
    this.now = now;
    this.bits = bits;
  }

  /** Null when too many salts are outstanding. */
  issue(): Challenge | null {
    this.prune();
    if (this.issued.size >= CHALLENGE.maxOutstanding) return null;
    const salt = randomSalt();
    const held = { bits: this.bits, expires: this.now() + CHALLENGE.ttlMs };
    this.issued.set(salt, held);
    return { salt, ...held };
  }

  spend(stamp: Stamp, eventId: Hex): StampRefusal | null {
    this.prune();
    const held = this.issued.get(stamp.salt);
    if (held === undefined) return "stamp_unknown";
    this.issued.delete(stamp.salt);
    return stampIsValid(stamp, eventId, held.bits) ? null : "stamp_invalid";
  }

  private prune(): void {
    const now = this.now();
    for (const [salt, held] of this.issued) {
      if (held.expires <= now) this.issued.delete(salt);
    }
  }
}
