import { parentPort } from "node:worker_threads";
import { answerVerify } from "@gallants/protocol";

/** One verifier thread: answers each `{ id, inputs }` with `{ id, verdicts }`. */
if (parentPort === null)
  throw new Error("verify-worker must run as a worker thread");
const port = parentPort;
port.on("message", (message: unknown) => {
  port.postMessage(answerVerify(message));
});
