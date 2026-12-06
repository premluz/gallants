import { parentPort } from "node:worker_threads";
import { check } from "./checked.ts";

/** One verifier thread: answers each `{ id, inputs }` with `{ id, verdicts }`. */
if (parentPort === null)
  throw new Error("verify-worker must run as a worker thread");
const port = parentPort;
port.on("message", (message: unknown) => {
  if (
    typeof message !== "object" ||
    message === null ||
    !("id" in message) ||
    !("inputs" in message) ||
    !Array.isArray(message.inputs)
  ) {
    throw new Error("verify-worker received a malformed request");
  }
  port.postMessage({ id: message.id, verdicts: message.inputs.map(check) });
});
