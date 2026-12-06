import type { SignedEvent } from "@gallants/protocol";
import { seededRandom } from "@gallants/protocol/testing";
import type { KeepTransport, PullPage, PushOutcome } from "@gallants/store";
import type { Keep } from "../keep.ts";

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
    return this.call(async () =>
      structuredClone(await this.server.pull(scope, cursor)),
    );
  }

  private async call<T>(work: () => Promise<T>): Promise<T> {
    if (!this.online) throw new ConnectionCut("(offline)");
    if (this.random() < this.cutRate) {
      this.cuts.before += 1;
      throw new ConnectionCut("before the Keep");
    }
    const answer = await work();
    if (this.random() < this.cutRate) {
      this.cuts.after += 1;
      throw new ConnectionCut("after the Keep");
    }
    return answer;
  }
}
