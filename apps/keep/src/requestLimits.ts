// What one client may ask of the Keep (TASK-078, RISK-05 of DOC-017): a stranger who
// floods must not keep a member from syncing. Counters live in memory and hold an
// address or a session token for one window at most.
import { HttpError, STATUS } from "./http-util.ts";

export type RequestLimits = {
  windowMs: number;
  /** Requests of any kind from one network address. Members may share an address. */
  perAddress: number;
  /** Requests under one session. */
  perSession: number;
  /** Sign-in challenges one address may ask for. */
  helloPerAddress: number;
  /** Recovery bundles one address may write or delete. */
  bundleWritesPerAddress: number;
  /** Sign-in challenges kept at once; the oldest gives way to a new one. */
  challenges: number;
  subscriptionsPerSession: number;
  subscriptions: number;
};

/**
 * Planning figures for REQ-006's pilot Chapter, set by the architect. A mobile carrier
 * puts hundreds of members behind one address, and an urgent Call wakes them at once,
 * so the limits per address only brake a flood; the limit per session is the tight one.
 */
export const DEFAULT_REQUEST_LIMITS: RequestLimits = {
  windowMs: 60_000,
  perAddress: 6000,
  perSession: 600,
  helloPerAddress: 1200,
  bundleWritesPerAddress: 10,
  challenges: 10_000,
  subscriptionsPerSession: 8,
  subscriptions: 5000,
};

/** The settings a host may give for the limits per address; the rest stay as built. */
export const LIMIT_SETTINGS = {
  perAddress: "KEEP_REQUESTS_PER_ADDRESS",
  helloPerAddress: "KEEP_SIGN_INS_PER_ADDRESS",
} as const satisfies Partial<Record<keyof RequestLimits, string>>;

/** The default limits, with what the host set in the environment per minute. */
export function requestLimitsFrom(
  env: Readonly<Record<string, string | undefined>>,
): RequestLimits {
  const limits = { ...DEFAULT_REQUEST_LIMITS };
  for (const field of ["perAddress", "helloPerAddress"] as const) {
    const name = LIMIT_SETTINGS[field];
    const given = env[name];
    if (given === undefined || given === "") continue;
    const value = Number(given);
    if (!Number.isSafeInteger(value) || value < 1) {
      throw new Error(`${name} must be a whole number above 0, not "${given}"`);
    }
    limits[field] = value;
  }
  return limits;
}

type Window = { start: number; count: number };

/** A fixed window per key; ended windows are dropped once per window. */
export class WindowLimit {
  private readonly windows = new Map<string, Window>();
  private swept = Number.NEGATIVE_INFINITY;
  private readonly now: () => number;
  private readonly rule: { perWindow: number; windowMs: number; what: string };

  constructor(
    now: () => number,
    rule: { perWindow: number; windowMs: number; what: string },
  ) {
    this.now = now;
    this.rule = rule;
  }

  /** Counts one; refuses with 429 once the key's window is full. */
  take(key: string): void {
    const now = this.now();
    const { perWindow, windowMs, what } = this.rule;
    this.sweep(now);
    const held = this.windows.get(key);
    const window =
      held === undefined || now - held.start >= windowMs
        ? { start: now, count: 0 }
        : held;
    if (window.count >= perWindow) {
      throw new HttpError(STATUS.tooMany, `too many ${what}; wait and retry`);
    }
    this.windows.set(key, { ...window, count: window.count + 1 });
  }

  private sweep(now: number): void {
    if (now - this.swept < this.rule.windowMs) return;
    this.swept = now;
    for (const [key, window] of this.windows) {
      if (now - window.start >= this.rule.windowMs) this.windows.delete(key);
    }
  }
}

/** Open subscriptions, counted in all and per session. */
export class SubscriptionCount {
  private readonly open = new Map<string, number>();
  private total = 0;
  private readonly limits: RequestLimits;

  constructor(limits: RequestLimits) {
    this.limits = limits;
  }

  /** Takes a place for the session, or says no; the result gives the place back. */
  enter(token: string): (() => void) | null {
    const mine = this.open.get(token) ?? 0;
    const { subscriptions, subscriptionsPerSession } = this.limits;
    if (this.total >= subscriptions || mine >= subscriptionsPerSession) {
      return null;
    }
    this.open.set(token, mine + 1);
    this.total += 1;
    let isHeld = true;
    return () => {
      if (!isHeld) return;
      isHeld = false;
      this.total -= 1;
      const left = (this.open.get(token) ?? 1) - 1;
      if (left === 0) this.open.delete(token);
      else this.open.set(token, left);
    };
  }
}

/** The limits of one Keep server, each with its own counters. */
export class RequestGate {
  readonly subscriptions: SubscriptionCount;
  readonly bundleWrites: WindowLimit;
  private readonly addresses: WindowLimit;
  private readonly sessions: WindowLimit;
  private readonly hellos: WindowLimit;

  constructor(now: () => number, limits: RequestLimits) {
    const { windowMs } = limits;
    const limit = (perWindow: number, what: string) =>
      new WindowLimit(now, { perWindow, windowMs, what });
    this.addresses = limit(limits.perAddress, "requests from this address");
    this.sessions = limit(limits.perSession, "requests in this session");
    this.hellos = limit(limits.helloPerAddress, "sign-ins from this address");
    this.bundleWrites = limit(limits.bundleWritesPerAddress, "bundle writes");
    this.subscriptions = new SubscriptionCount(limits);
  }

  request(address: string): void {
    this.addresses.take(address);
  }

  session(token: string): void {
    this.sessions.take(token);
  }

  hello(address: string): void {
    this.hellos.take(address);
  }
}
