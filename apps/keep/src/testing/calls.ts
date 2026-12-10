// A Report walked to an open Call by any Warden, for tests that need a Call the Keep
// holds: it takes a Summons only to one (ADR-023, decision 8; ADR-024, decision 4).
import {
  EVENT,
  type JsonObject,
  type KeyPair,
  type SignedEvent,
} from "@gallants/protocol";
import {
  callFields,
  DARA,
  entityId,
  makeEvent,
  reportFields,
} from "@gallants/protocol/testing";

const REPORT_STEPS = "role:warden+participants";
/** Who reads each step (ADR-022, decision 2; ADR-024, decision 1). */
const AUDIENCE: Readonly<Record<string, string>> = {
  [EVENT.reportQualified]: `${REPORT_STEPS}+role:marshal`,
  [EVENT.callOpened]: "role:warden+role:marshal",
};

export type WardenAt = { keys: KeyPair; grant: SignedEvent };

/** Four events from `lamport` on; `fields` add to the Call's own. */
export function callBy(
  warden: WardenAt,
  call: string,
  fields: JsonObject = {},
  lamport = 2,
): SignedEvent[] {
  const report = entityId(`report-of-${call}`);
  const step = (type: string, entity: string, at: number, payload = {}) =>
    makeEvent({
      type,
      by: warden.keys,
      entity,
      lamport: at,
      auth: warden.grant,
      visibility: AUDIENCE[type] ?? REPORT_STEPS,
      fields: payload,
    });
  return [
    makeEvent({
      type: EVENT.reportSubmitted,
      by: DARA,
      entity: report,
      lamport,
      visibility: REPORT_STEPS,
      fields: reportFields("Invented need"),
    }),
    step(EVENT.reportReviewStarted, report, lamport + 1),
    step(EVENT.reportQualified, report, lamport + 2, { call }),
    step(EVENT.callOpened, call, lamport + 3, {
      report,
      fields: { ...callFields("Invented need"), ...fields },
    }),
  ];
}
