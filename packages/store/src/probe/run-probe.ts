import {
  type ProbeRequest,
  type ProbeResult,
  parseProbeMessage,
} from "./probe-types.ts";

/** Runs the storage probe in a dedicated worker, where OPFS sync handles exist. */
export function runStorageProbe(request: ProbeRequest): Promise<ProbeResult> {
  const worker = new Worker(
    new URL("./storage-probe.worker.ts", import.meta.url),
    {
      type: "module",
    },
  );
  return new Promise<ProbeResult>((resolve, reject) => {
    worker.addEventListener("message", (event) => {
      worker.terminate();
      try {
        const message = parseProbeMessage(event.data);
        if (message.kind === "error") reject(new Error(message.message));
        else resolve(message.result);
      } catch (error) {
        reject(error);
      }
    });
    worker.addEventListener("error", (event) => {
      worker.terminate();
      reject(new Error(`storage probe worker failed: ${event.message}`));
    });
    worker.postMessage(request);
  });
}
