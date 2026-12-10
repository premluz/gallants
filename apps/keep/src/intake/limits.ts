import { createHmac, randomBytes } from "node:crypto";

const HOUR_MS = 60 * 60_000;
const DAY_MS = 24 * HOUR_MS;
const SALT_BYTES = 16;

export type Allowance = { perHour: number; perDay: number };

/** Starting values (ADR-021, decision 9); a Keep's operator may set others. */
export const DEFAULT_ALLOWANCES = {
  address: { perHour: 5, perDay: 20 },
  contact: { perHour: 3, perDay: 6 },
} as const satisfies Record<string, Allowance>;

export type LimitKind = keyof typeof DEFAULT_ALLOWANCES;

/** The same phone number or address however it was typed. */
export function normalizeContact(contact: string): string {
  return contact.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/**
 * Counts Reports per network address and per contact detail without keeping either:
 * a counter is filed under an HMAC keyed with a value redrawn every day, and redrawing
 * drops every counter, so nothing outlives 24 hours.
 */
export class IntakeLimits {
  private readonly now: () => number;
  private readonly allowances: Record<LimitKind, Allowance>;
  private salt: Buffer = Buffer.alloc(0);
  private drawn = Number.NEGATIVE_INFINITY;
  private readonly taken = new Map<string, number[]>();

  constructor(now: () => number, allowances: Record<LimitKind, Allowance>) {
    this.now = now;
    this.allowances = allowances;
  }

  /** Whether every value is still inside its allowance; counts nothing. */
  allows(values: Readonly<Record<LimitKind, string>>): boolean {
    const now = this.now();
    this.redraw(now);
    return this.kinds().every((kind) => {
      const times = this.taken.get(this.keyOf(kind, values[kind])) ?? [];
      const { perHour, perDay } = this.allowances[kind];
      const lastHour = times.filter((time) => now - time < HOUR_MS).length;
      return lastHour < perHour && times.length < perDay;
    });
  }

  /** Counts one Report against each value. */
  count(values: Readonly<Record<LimitKind, string>>): void {
    const now = this.now();
    this.redraw(now);
    for (const kind of this.kinds()) {
      const key = this.keyOf(kind, values[kind]);
      this.taken.set(key, [...(this.taken.get(key) ?? []), now]);
    }
  }

  private kinds(): LimitKind[] {
    return ["address", "contact"];
  }

  private keyOf(kind: LimitKind, value: string): string {
    return createHmac("sha256", this.salt)
      .update(`${kind}|${value}`)
      .digest("hex");
  }

  private redraw(now: number): void {
    if (now - this.drawn < DAY_MS) return;
    this.salt = randomBytes(SALT_BYTES);
    this.drawn = now;
    this.taken.clear();
  }
}
