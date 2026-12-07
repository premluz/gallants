import type { BundleKeys } from "@gallants/protocol";
import { type DeriveRequest, parseDeriveReply } from "./deriveMessages.ts";

/** One worker per derivation, ended as soon as it answers: its memory goes with it. */
export function deriveInWorker(
  passphrase: string,
  recoveryName: string,
  onProgress: (share: number) => void,
): Promise<BundleKeys> {
  const worker = new Worker(
    new URL("./bundleKeys.worker.ts", import.meta.url),
    {
      type: "module",
    },
  );
  return new Promise<BundleKeys>((resolve, reject) => {
    worker.addEventListener("message", (event) => {
      try {
        const reply = parseDeriveReply(event.data);
        if (reply.kind === "progress") onProgress(reply.share);
        else if (reply.kind === "done") resolve(reply.keys);
        else reject(new Error(`Bundle keys: ${reply.message}`));
      } catch (error) {
        reject(error);
      }
    });
    worker.addEventListener("error", (event) => {
      reject(new Error(`Bundle worker failed: ${event.message}`));
    });
    const request: DeriveRequest = { passphrase, recoveryName };
    worker.postMessage(request);
  }).finally(() => worker.terminate());
}
