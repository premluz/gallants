import { Worker } from "node:worker_threads";
import { PooledVerifier, type VerifyPort } from "@gallants/protocol";

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

function threadPort(): VerifyPort {
  const worker = new Worker(new URL("./verify-worker.ts", import.meta.url));
  return {
    post: (request) => worker.postMessage(request),
    onAnswer: (listener) => worker.on("message", listener),
    onError: (listener) =>
      worker.on("error", (error: unknown) => listener(asError(error))),
    terminate: async () => {
      await worker.terminate();
    },
  };
}

/**
 * Verifies pushed events on worker threads, so a burst of pushes uses every core and
 * the main thread stays free for pulls (TASK-025, FACT-035).
 */
export class VerifierPool extends PooledVerifier {
  constructor(size: number, broken: (error: Error) => void) {
    if (!Number.isInteger(size) || size < 1) {
      throw new Error(`a verifier pool needs at least one thread, not ${size}`);
    }
    super(Array.from({ length: size }, threadPort), broken);
  }
}
