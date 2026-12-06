import { answerVerify } from "@gallants/protocol";

/** One verifier Web Worker: answers each `{ id, inputs }` with `{ id, verdicts }`. */
self.addEventListener("message", (event: MessageEvent) => {
  self.postMessage(answerVerify(event.data));
});
