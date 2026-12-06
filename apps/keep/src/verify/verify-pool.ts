import { Worker } from "node:worker_threads";
import { type Checked, parseChecked, type Verifier } from "./checked.ts";

type Pending = {
  resolve: (verdicts: Checked[]) => void;
  reject: (error: Error) => void;
};

/** Below this many events per thread a batch is not worth splitting further. */
const MIN_SLICE = 16;

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

/**
 * Verifies pushed events on worker threads, so a burst of pushes uses every core and
 * the main thread stays free for pulls (TASK-025, FACT-035). A worker that fails breaks
 * the pool: pending and later calls are rejected, and `broken` is told once.
 */
export class VerifierPool implements Verifier {
  private readonly workers: Worker[];
  private readonly pending = new Map<number, Pending>();
  private readonly broken: (error: Error) => void;
  private nextId = 0;
  private nextWorker = 0;
  private failure: Error | null = null;

  constructor(size: number, broken: (error: Error) => void) {
    if (!Number.isInteger(size) || size < 1) {
      throw new Error(`a verifier pool needs at least one thread, not ${size}`);
    }
    this.broken = broken;
    this.workers = Array.from({ length: size }, () => {
      const worker = new Worker(new URL("./verify-worker.ts", import.meta.url));
      worker.on("message", (message: unknown) => {
        try {
          this.answer(message);
        } catch (error) {
          this.fail(asError(error));
        }
      });
      worker.on("error", (error: unknown) => this.fail(asError(error)));
      return worker;
    });
  }

  async check(inputs: readonly unknown[]): Promise<Checked[]> {
    const slices = Math.max(
      1,
      Math.min(this.workers.length, Math.floor(inputs.length / MIN_SLICE)),
    );
    const per = Math.ceil(inputs.length / slices);
    const parts = Array.from({ length: slices }, (_, n) =>
      this.ask(inputs.slice(n * per, (n + 1) * per)),
    );
    return (await Promise.all(parts)).flat();
  }

  async close(): Promise<void> {
    await Promise.all(this.workers.map((worker) => worker.terminate()));
  }

  private ask(inputs: readonly unknown[]): Promise<Checked[]> {
    return new Promise((resolve, reject) => {
      if (this.failure !== null) {
        reject(this.failure);
        return;
      }
      const worker = this.workers[this.nextWorker++ % this.workers.length];
      if (worker === undefined) throw new Error("no verifier thread");
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject });
      worker.postMessage({ id, inputs });
    });
  }

  private answer(message: unknown): void {
    if (typeof message !== "object" || message === null) {
      throw new Error("a verifier thread sent a malformed answer");
    }
    const id = "id" in message ? message.id : null;
    const verdicts = "verdicts" in message ? message.verdicts : null;
    if (typeof id !== "number" || !Array.isArray(verdicts)) {
      throw new Error(
        "a verifier thread sent an answer without id or verdicts",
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
