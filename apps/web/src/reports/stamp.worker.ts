// The stamp of ADR-021 is tens of thousands of hashes, seconds on a phone (FACT-049);
// a worker keeps the form responsive meanwhile.
import { workStamp } from "@gallants/protocol";
import { parseStampRequest, type StampReply } from "./stampMessages.ts";

type WorkerPort = {
  postMessage(message: StampReply): void;
  addEventListener(
    type: "message",
    listener: (event: MessageEvent) => void,
  ): void;
};
const port: WorkerPort = globalThis;

port.addEventListener("message", (event) => {
  try {
    const { salt, eventId, bits } = parseStampRequest(event.data);
    port.postMessage({ kind: "done", stamp: workStamp(salt, eventId, bits) });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    port.postMessage({ kind: "failed", message });
  }
});
