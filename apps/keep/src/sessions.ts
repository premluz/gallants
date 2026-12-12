import { type Hex, verifyHello } from "@gallants/protocol";

export const SESSION = {
  challengeTtlMs: 60_000,
  sessionTtlMs: 60 * 60_000,
  randomBytes: 32,
} as const;

/** Who the bearer is. What they may read is decided per request, never cached here. */
export type Session = { persona: Hex; expires: number };

const HEX_RADIX = 16;
const HEX_DIGITS = 2;

function randomHex(): Hex {
  const bytes = crypto.getRandomValues(new Uint8Array(SESSION.randomBytes));
  return Array.from(bytes, (byte) =>
    byte.toString(HEX_RADIX).padStart(HEX_DIGITS, "0"),
  ).join("");
}

/**
 * One-time challenges and bearer sessions for `hello` (SPEC-005). In memory: a Keep
 * restart ends every session and clients say hello again.
 */
export class Sessions {
  private readonly challenges = new Map<string, number>();
  private readonly sessions = new Map<string, Session>();
  private readonly now: () => number;

  private readonly maxChallenges: number;

  constructor(now: () => number, maxChallenges: number) {
    this.now = now;
    this.maxChallenges = maxChallenges;
  }

  /**
   * A full table drops its oldest challenge, not the new one: a sign-in answers within
   * moments, so a flood of unanswered challenges pushes out its own.
   */
  challenge(): Hex {
    this.prune();
    while (this.challenges.size >= this.maxChallenges) {
      const [oldest] = this.challenges.keys();
      if (oldest === undefined) break;
      this.challenges.delete(oldest);
    }
    const challenge = randomHex();
    this.challenges.set(challenge, this.now() + SESSION.challengeTtlMs);
    return challenge;
  }

  /** Consumes the challenge whatever the outcome, so a proof can never be replayed. */
  open(proof: {
    persona: Hex;
    challenge: Hex;
    signature: Hex;
  }): { token: string; session: Session } | null {
    this.prune();
    const known = this.challenges.delete(proof.challenge);
    if (!known || !verifyHello(proof.challenge, proof.persona, proof.signature))
      return null;
    const session = {
      persona: proof.persona,
      expires: this.now() + SESSION.sessionTtlMs,
    };
    const token = randomHex();
    this.sessions.set(token, session);
    return { token, session };
  }

  /** Sessions still open, for the Keep's status (ADR-028, decision 13). */
  count(): number {
    this.prune();
    return this.sessions.size;
  }

  check(token: string): Session | null {
    this.prune();
    return this.sessions.get(token) ?? null;
  }

  private prune(): void {
    const now = this.now();
    for (const [challenge, expires] of this.challenges) {
      if (expires <= now) this.challenges.delete(challenge);
    }
    for (const [token, session] of this.sessions) {
      if (session.expires <= now) this.sessions.delete(token);
    }
  }
}
