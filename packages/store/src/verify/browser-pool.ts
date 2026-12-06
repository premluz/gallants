import { PooledVerifier, type VerifyPort } from "@gallants/protocol";

/** Used when the browser does not say how many cores it has. */
const FALLBACK_WORKERS = 2;

function webWorkerPort(): VerifyPort {
  const worker = new Worker(new URL("./verify.worker.ts", import.meta.url), {
    type: "module",
  });
  return {
    post: (request) => worker.postMessage(request),
    onAnswer: (listener) =>
      worker.addEventListener("message", (event) => listener(event.data)),
    onError: (listener) =>
      worker.addEventListener("error", (event) =>
        listener(new Error(`a verifier worker failed: ${event.message}`)),
      ),
    terminate: async () => worker.terminate(),
  };
}

/** One worker per core the browser reports, so a large sync uses all of them. */
export function workerCount(): number {
  const cores = navigator.hardwareConcurrency;
  return Number.isInteger(cores) && cores > 0 ? cores : FALLBACK_WORKERS;
}

/**
 * Verifies pulled events on Web Workers (TASK-026): one core verified 10,000 events
 * in 7.1 s on a phone against a 5 s budget (FACT-037). Pass it to `LocalStore`.
 */
export function browserVerifierPool(
  size: number,
  broken: (error: Error) => void,
): PooledVerifier {
  if (!Number.isInteger(size) || size < 1) {
    throw new Error(`a verifier pool needs at least one worker, not ${size}`);
  }
  return new PooledVerifier(
    Array.from({ length: size }, webWorkerPort),
    broken,
  );
}
