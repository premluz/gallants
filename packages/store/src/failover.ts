import type { Hex, SignedEvent } from "@gallants/protocol";
import { KeepAnswered } from "./http-transport.ts";
import type { KeepTransport, PullPage, PushOutcome } from "./wire.ts";

/** Lower bound of the HTTP statuses that mean the server side failed. */
const SERVER_ERROR = 500;

/**
 * A refusal (4xx) is the Keep's answer and holds at every address; an unreachable
 * address, a timeout or a server failure (5xx, as from a proxy whose Keep is down)
 * is a reason to try the next one.
 */
function worthTryingNext(error: unknown): boolean {
  return !(error instanceof KeepAnswered) || error.status >= SERVER_ERROR;
}

/**
 * One Keep reached through several addresses (REQ-059). Calls go to the address that
 * last answered and move on to the next on failure. `keep` names the Keep for cursors,
 * so a move between addresses keeps them; a restored Keep behind an address announces
 * a new lineage, and the store re-pushes (REQ-058).
 */
export class FailoverTransport implements KeepTransport {
  readonly keep: string;
  readonly persona: Hex;
  private readonly addresses: readonly KeepTransport[];
  private current = 0;

  constructor(keep: string, addresses: readonly KeepTransport[]) {
    const [first] = addresses;
    if (first === undefined) throw new Error(`Keep ${keep} has no address`);
    this.persona = first.persona;
    this.keep = keep;
    this.addresses = addresses;
  }

  /** The address that answered last, for reports. */
  answering(): string {
    const transport = this.addresses[this.current];
    if (transport === undefined) throw new Error("no current address");
    return transport.keep;
  }

  push(events: readonly SignedEvent[]): Promise<PushOutcome[]> {
    return this.tryEach((transport) => transport.push(events));
  }

  pull(scope: string, cursor: string | null): Promise<PullPage> {
    return this.tryEach((transport) => transport.pull(scope, cursor));
  }

  private async tryEach<T>(
    call: (transport: KeepTransport) => Promise<T>,
  ): Promise<T> {
    const failures: string[] = [];
    for (let step = 0; step < this.addresses.length; step += 1) {
      const index = (this.current + step) % this.addresses.length;
      const transport = this.addresses[index];
      if (transport === undefined) throw new Error(`no address ${index}`);
      try {
        const result = await call(transport);
        this.current = index;
        return result;
      } catch (error) {
        if (!worthTryingNext(error)) throw error;
        failures.push(`${transport.keep}: ${String(error)}`);
      }
    }
    throw new Error(
      `no address of ${this.keep} answered: ${failures.join("; ")}`,
    );
  }
}
