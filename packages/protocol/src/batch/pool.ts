import { type Checked, check, parseChecked, type Verifier } from "./checked.ts";

/** What a pool needs from one worker, whether a Node.js thread or a Web Worker. */
export interface VerifyPort {
  post(request: { id: number; inputs: readonly unknown[] }): void;
  onAnswer(listener: (message: unknown) => void): void;
  onError(listener: (error: Error) => void): void;
  terminate(): Promise<void>;
}

type Pending = {
  resolve: (verdicts: Checked[]) => void;
  reject: (error: Error) => void;
};

/** Below this many events per worker a batch is not worth splitting further. */
const MIN_SLICE = 16;

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

/** The worker side: answers `{ id, inputs }` with `{ id, verdicts }`. */
export function answerVerify(message: unknown): {
  id: unknown;
  verdicts: Checked[];
} {
  if (
    typeof message !== "object" ||
    message === null ||
    !("id" in message) ||
    !("inputs" in message) ||
    !Array.isArray(message.inputs)
  ) {
    throw new Error("a verifier worker received a malformed request");
  }
  return { id: message.id, verdicts: message.inputs.map(check) };
}

/**
 * Verifies a batch on several workers at once, so a large sync or a burst of pushes
 * uses every core (TASK-025, TASK-026). A worker that fails breaks the pool: pending
 * and later calls are rejected, and `broken` is told once.
 */
export class PooledVerifier implements Verifier {
  private readonly ports: readonly VerifyPort[];
  private readonly pending = new Map<number, Pending>();
  private readonly broken: (error: Error) => void;
  private nextId = 0;
  private nextPort = 0;
  private failure: Error | null = null;

  constructor(ports: readonly VerifyPort[], broken: (error: Error) => void) {
    if (ports.length < 1) throw new Error("a verifier pool needs a worker");
    this.broken = broken;
    this.ports = ports;
    for (const port of ports) {
      port.onAnswer((message) => {
        try {
          this.answer(message);
        } catch (error) {
          this.fail(asError(error));
        }
      });
      port.onError((error) => this.fail(error));
    }
  }

  async check(inputs: readonly unknown[]): Promise<Checked[]> {
    const slices = Math.max(
      1,
      Math.min(this.ports.length, Math.floor(inputs.length / MIN_SLICE)),
    );
    const per = Math.ceil(inputs.length / slices);
    const parts = Array.from({ length: slices }, (_, n) =>
      this.ask(inputs.slice(n * per, (n + 1) * per)),
    );
    return (await Promise.all(parts)).flat();
  }

  async close(): Promise<void> {
    await Promise.all(this.ports.map((port) => port.terminate()));
  }

  private ask(inputs: readonly unknown[]): Promise<Checked[]> {
    return new Promise((resolve, reject) => {
      if (this.failure !== null) {
        reject(this.failure);
        return;
      }
      const port = this.ports[this.nextPort++ % this.ports.length];
      if (port === undefined) throw new Error("no verifier worker");
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject });
      try {
        port.post({ id, inputs });
      } catch (error) {
        // Input that cannot cross to a worker is the caller's fault, not the worker's.
        this.pending.delete(id);
        reject(
          new Error("a batch could not be sent to a verifier worker", {
            cause: error,
          }),
        );
      }
    });
  }

  private answer(message: unknown): void {
    if (typeof message !== "object" || message === null) {
      throw new Error("a verifier worker sent a malformed answer");
    }
    const id = "id" in message ? message.id : null;
    const verdicts = "verdicts" in message ? message.verdicts : null;
    if (typeof id !== "number" || !Array.isArray(verdicts)) {
      throw new Error(
        "a verifier worker sent an answer without id or verdicts",
      );
    }
    const waiting = this.pending.get(id);
    if (waiting === undefined)
      throw new Error(`answer to unknown request ${id}`);
    this.pending.delete(id);
    waiting.resolve(verdicts.map(parseChecked));
  }

  private fail(error: Error): void {
    if (this.failure !== null) return;
    this.failure = error;
    for (const waiting of this.pending.values()) waiting.reject(error);
    this.pending.clear();
    this.broken(error);
  }
}
