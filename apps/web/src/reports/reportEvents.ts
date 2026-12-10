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
      visibility: REPORT_STEP_VISIBILITY,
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
