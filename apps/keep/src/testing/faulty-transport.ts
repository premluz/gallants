import type { SignedEvent } from "@gallants/protocol";
import type { KeepTransport, PullPage, PushOutcome } from "@gallants/store";
import type { Keep } from "../keep.ts";

// mulberry32: a small seeded generator, so a failing run can be replayed exactly.
const MULBERRY_INCREMENT = 0x6d2b79f5;
const MULBERRY_SHIFT_A = 15;
const MULBERRY_SHIFT_B = 7;
const MULBERRY_SHIFT_C = 14;
const MULBERRY_MASK_A = 1;
const MULBERRY_MASK_B = 61;
const UINT32_RANGE = 2 ** 32;

export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + MULBERRY_INCREMENT) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> MULBERRY_SHIFT_A), t | MULBERRY_MASK_A);
    t ^= t + Math.imul(t ^ (t >>> MULBERRY_SHIFT_B), t | MULBERRY_MASK_B);
    return ((t ^ (t >>> MULBERRY_SHIFT_C)) >>> 0) / UINT32_RANGE;
  };
}

export class ConnectionCut extends Error {
  constructor(where: string) {
    super(`connection cut ${where}`);
    this.name = "ConnectionCut";
  }
}

/**
 * Talks to a Keep in the same process and cuts the connection at random: before the
 * request reaches the Keep, or after the Keep acted but before the answer arrives.
 * The second kind is the one that tests idempotency (REQ-048).
 */
export class FaultyTransport implements KeepTransport {
  readonly keep = "keep-under-test";
  online = true;
  readonly cuts = { before: 0, after: 0 };
  private readonly server: Keep;
  private readonly random: () => number;
  private readonly cutRate: number;

  constructor(server: Keep, options: { seed: number; cutRate: number }) {
    this.server = server;
    this.random = seededRandom(options.seed);
    this.cutRate = options.cutRate;
  }

  async push(events: readonly SignedEvent[]): Promise<PushOutcome[]> {
    return this.call(() => this.server.push(structuredClone(events)));
  }

  async pull(scope: string, cursor: string | null): Promise<PullPage> {
    return this.call(() => structuredClone(this.server.pull(scope, cursor)));
  }

  private async call<T>(work: () => T): Promise<T> {
    if (!this.online) throw new ConnectionCut("(offline)");
    if (this.random() < this.cutRate) {
      this.cuts.before += 1;
      throw new ConnectionCut("before the Keep");
    }
    const answer = work();
    if (this.random() < this.cutRate) {
      this.cuts.after += 1;
      throw new ConnectionCut("after the Keep");
    }
    return answer;
  }
}
