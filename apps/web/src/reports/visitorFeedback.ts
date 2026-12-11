// The reporter says whether help arrived, through the private link (REQ-083; ADR-023,
// decision 13). Needs a connection: a Visitor's device keeps no store.
import { feedbackEvent } from "./reportEvents.ts";
import { followUp, type Sent, type VisitorDeps } from "./visitorReports.ts";

export type Feedback = { helped: boolean; note: string };

export function sendFeedback(
  code: string,
  feedback: Feedback,
  deps: VisitorDeps,
): Promise<Sent> {
  const fresh = { now: deps.now(), id: deps.id };
  return followUp(code, deps, (key, place) =>
    feedbackEvent(key, place, feedback, fresh),
  );
}
