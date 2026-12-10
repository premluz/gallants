import type { Stamp } from "@gallants/protocol";
import { parseStampReply, type StampRequest } from "./stampMessages.ts";

/** One worker per stamp, ended as soon as it answers. */
export function stampInWorker(request: StampRequest): Promise<Stamp> {
  const worker = new Worker(new URL("./stamp.worker.ts", import.meta.url), {
    type: "module",
  });
  return new Promise<Stamp>((resolve, reject) => {
    worker.addEventListener("message", (event) => {
      try {
        const reply = parseStampReply(event.data);
        if (reply.kind === "done") resolve(reply.stamp);
        else reject(new Error(`Stamp: ${reply.message}`));
      } catch (error) {
        reject(error);
      }
    });
    worker.addEventListener("error", (event) => {
      reject(new Error(`Stamp worker failed: ${event.message}`));
    });
    worker.postMessage(request);
  }).finally(() => worker.terminate());
}
