// The passphrase stretch of ADR-018 takes a quarter of a second on a laptop and longer
// on a phone, with 128 MiB in use; a worker keeps the page responsive meanwhile.
import { deriveBundleKeys } from "@gallants/protocol";
import { type DeriveReply, parseDeriveRequest } from "./deriveMessages.ts";

type WorkerPort = {
  postMessage(message: DeriveReply): void;
  addEventListener(
    type: "message",
    listener: (event: MessageEvent) => void,
  ): void;
};
const port: WorkerPort = globalThis;

const STEPS = 100;

port.addEventListener("message", (event) => {
  const run = async () => {
    const { passphrase, recoveryName } = parseDeriveRequest(event.data);
    let reported = -1;
    const keys = await deriveBundleKeys(passphrase, recoveryName, (share) => {
      // Whole percents only: the library reports far more often than a bar can show.
      const step = Math.floor(share * STEPS);
      if (step === reported) return;
      reported = step;
      port.postMessage({ kind: "progress", share: step / STEPS });
    });
    port.postMessage({ kind: "done", keys });
  };
  run().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    port.postMessage({ kind: "failed", message });
  });
});
