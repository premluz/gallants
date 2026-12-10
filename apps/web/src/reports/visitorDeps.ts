import { randomId } from "../account/profileEvent.ts";
import { keepUrl } from "../order.ts";
import { stampInWorker } from "./stampInWorker.ts";
import type { VisitorDeps } from "./visitorReports.ts";

/** What a Visitor's Report needs from this browser: its Keep, clock, randomness, worker. */
export function visitorDeps(): VisitorDeps {
  return { keep: keepUrl(), now: Date.now, id: randomId, work: stampInWorker };
}
