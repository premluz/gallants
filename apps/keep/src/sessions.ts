import { type Hex, verifyHello } from "@gallants/protocol";

export const SESSION = {
  challengeTtlMs: 60_000,
  sessionTtlMs: 60 * 60_000,
  randomBytes: 32,
} as const;

export type Session = {
  persona: Hex;
  scopes: readonly string[];
  expires: number;
};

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
 * restart ends every session and clients say hello again. Scopes are fixed for the
 * life of a session, so a revoked role keeps read access until it expires (PROG-016).
 */
export class Sessions {
  private readonly challenges = new Map<string, number>();
  private readonly sessions = new Map<string, Session>();
  private readonly now: () => number;

  constructor(now: () => number) {
    this.now = now;
  }

  challenge(): Hex {
    this.prune();
    const challenge = randomHex();
    this.challenges.set(challenge, this.now() + SESSION.challengeTtlMs);
    return challenge;
  }

  /** Consumes the challenge whatever the outcome, so a proof can never be replayed. */
  open(
    proof: { persona: Hex; challenge: Hex; signature: Hex },
    scopesFor: (persona: Hex) => string[],
  ): { token: string; session: Session } | null {
    this.prune();
    const known = this.challenges.delete(proof.challenge);
    if (!known || !verifyHello(proof.challenge, proof.persona, proof.signature))
      return null;
    const session = {
      persona: proof.persona,
      scopes: scopesFor(proof.persona),
      expires: this.now() + SESSION.sessionTtlMs,
    };
    const token = randomHex();
    this.sessions.set(token, session);
    return { token, session };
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
