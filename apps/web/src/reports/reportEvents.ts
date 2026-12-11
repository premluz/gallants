// The signed events a reporter's device makes for a Report (ADR-021). Pure: the caller
// supplies keys, clock values and random ids.
import {
  createEvent,
  EVENT,
  type Hex,
  type JsonObject,
  type KeyPair,
  type ReportForm,
  type SignedEvent,
} from "@gallants/protocol";

/** Wardens and the creator read a Report's steps (ADR-021, decision 6). */
export const REPORT_STEP_VISIBILITY = "role:warden+participants";
/** Marshals read the feedback too: a Deed is recorded on it (ADR-023, decision 13). */
const FEEDBACK_VISIBILITY = "role:warden+role:marshal+participants";

const FIRST_LAMPORT = 1;

export type Fresh = { now: number; id: () => Hex };

/** Where a Report is and what its creator's next clock value is. */
export type ReportPlace = { scope: string; entity: Hex; lamport: number };

function step(
  by: KeyPair,
  place: ReportPlace,
  type: string,
  payload: JsonObject,
  fresh: Fresh,
  visibility = REPORT_STEP_VISIBILITY,
): SignedEvent {
  return createEvent(
    {
      type,
      scope: place.scope,
      entity: place.entity,
      auth: null,
      lamport: place.lamport,
      parents: [],
      created_at: fresh.now,
      visibility,
      payload: { ...payload, salt: fresh.id() },
    },
    by.secretKey,
  );
}

export function submittedEvent(
  by: KeyPair,
  scope: string,
  form: ReportForm,
  fresh: Fresh,
): SignedEvent {
  const place = { scope, entity: fresh.id(), lamport: FIRST_LAMPORT };
  return step(by, place, EVENT.reportSubmitted, { fields: { ...form } }, fresh);
}

export function infoAddedEvent(
  by: KeyPair,
  place: ReportPlace,
  info: string,
  fresh: Fresh,
): SignedEvent {
  return step(by, place, EVENT.reportInfoAdded, { info }, fresh);
}

export function withdrawnEvent(
  by: KeyPair,
  place: ReportPlace,
  fresh: Fresh,
): SignedEvent {
  return step(by, place, EVENT.reportWithdrawn, {}, fresh);
}

/** Whether help arrived, with an optional note; an empty note is left out. */
export function feedbackEvent(
  by: KeyPair,
  place: ReportPlace,
  feedback: { helped: boolean; note: string },
  fresh: Fresh,
): SignedEvent {
  const note = feedback.note.trim();
  const payload = {
    helped: feedback.helped ? "yes" : "no",
    ...(note === "" ? {} : { note }),
  };
  const type = EVENT.reportFeedback;
  return step(by, place, type, payload, fresh, FEEDBACK_VISIBILITY);
}
