import type { SignedEvent } from "../envelope.ts";
import { ORDER_SCOPE } from "../reducers/skills.ts";
import { EVENT } from "../schemas.ts";
import {
  ALDA,
  BRAN,
  CATO,
  DARA,
  EDDA,
  entityId,
  makeEvent,
  personaScope,
  qualified,
  ROOT,
  reportFields,
  summonsFields,
} from "../testing/fixtures.ts";
import { circleEvents, seneschalGrant } from "./circleScenario.ts";

const REPORT = entityId("report-1");
const ERASED_REPORT = entityId("report-2");
const LATE_REPORT = entityId("report-3");
const SUMMONS = entityId("summons-1");
const SENT = summonsFields(entityId("call-1"), DARA.publicKey);

function grant(
  by: typeof ROOT,
  to: typeof ROOT,
  role: string,
  lamport: number,
  auth?: SignedEvent,
): SignedEvent {
  return makeEvent({
    type: EVENT.roleGranted,
    by,
    entity: entityId(`grant-${role}`),
    lamport,
    fields: { grantee: to.publicKey, role },
    ...(auth === undefined ? {} : { auth }),
  });
}

function roles() {
  const steward = grant(ROOT, ALDA, "steward", 1);
  const warden = grant(ALDA, BRAN, "warden", 2, steward);
  const marshal = grant(ALDA, CATO, "marshal", 2, steward);
  const wardenRevoked = makeEvent({
    type: EVENT.roleRevoked,
    by: ALDA,
    entity: warden.header.entity,
    lamport: 6,
    auth: steward,
  });
  // Edda holds no role, so this grant must count for nothing.
  const forged = grant(EDDA, EDDA, "warden", 2);
  return { steward, warden, marshal, wardenRevoked, forged };
}

function reportEvents(warden: SignedEvent, forged: SignedEvent): SignedEvent[] {
  const step = (
    type: string,
    by: typeof ROOT,
    lamport: number,
    entity: string,
    auth?: SignedEvent,
    fields = {},
  ) =>
    makeEvent({
      type,
      by,
      entity,
      lamport,
      fields,
      ...(auth === undefined ? {} : { auth }),
    });
  const erased = step(
    EVENT.reportSubmitted,
    DARA,
    1,
    ERASED_REPORT,
    undefined,
    reportFields("Text that its author later erases"),
  );
  return [
    step(
      EVENT.reportSubmitted,
      DARA,
      1,
      REPORT,
      undefined,
      reportFields("An elderly neighbour needs shopping done"),
    ),
    step(EVENT.reportReviewStarted, BRAN, 3, REPORT, warden),
    // Two decisions made at the same lamport: the lower event id wins.
    step(EVENT.reportQualified, BRAN, 4, REPORT, warden, {
      call: entityId("call-1"),
    }),
    step(EVENT.reportRejected, BRAN, 4, REPORT, warden, {
      reason: "duplicate",
    }),
    step(EVENT.reportReviewStarted, EDDA, 3, REPORT, forged),
    erased,
    step(EVENT.redacted, DARA, 2, entityId("redaction-1"), undefined, {
      target: erased.id,
      reason: "submitted by mistake",
    }),
    step(
      EVENT.reportSubmitted,
      DARA,
      7,
      LATE_REPORT,
      undefined,
      reportFields("A second request"),
    ),
    // Bran's role was revoked at lamport 6, so this is no longer authorized.
    step(EVENT.reportReviewStarted, BRAN, 8, LATE_REPORT, warden),
  ];
}

function otherEvents(marshal: SignedEvent): SignedEvent[] {
  const summons = (
    type: string,
    by: typeof ROOT,
    lamport: number,
    auth?: SignedEvent,
    fields = {},
  ) =>
    makeEvent({
      type,
      by,
      entity: SUMMONS,
      lamport,
      fields,
      ...(auth === undefined ? {} : { auth }),
    });
  const profile = (lamport: number, fields: Record<string, string>) =>
    makeEvent({
      type: EVENT.profileSet,
      by: DARA,
      entity: entityId("profile-dara"),
      lamport,
      scope: personaScope(DARA),
      fields: { fields },
    });
  return [
    summons(EVENT.summonsSent, CATO, 3, marshal, SENT),
    summons(EVENT.summonsAccepted, DARA, 4),
    summons(EVENT.summonsDeclined, DARA, 4),
    summons(EVENT.summonsAccepted, EDDA, 4),
    profile(1, { alias: "Dara of the Mill", area: "north" }),
    profile(2, { alias: "Dara" }),
    makeEvent({
      type: "quest.proposed",
      by: DARA,
      entity: entityId("quest-1"),
      lamport: 1,
      fields: { title: "A type this version does not know" },
    }),
  ];
}

// The Order's skill list: a Seneschal's entry counts, a member's does not.
function skillEvents(seneschal: SignedEvent): SignedEvent[] {
  const inOrder = { scope: ORDER_SCOPE, entity: entityId("skill-nursing") };
  const set = (by: typeof ROOT, lamport: number, label: string) =>
    makeEvent({
      ...inOrder,
      type: EVENT.skillSet,
      by,
      lamport,
      fields: { skill: "nursing", fields: { label, regulated: "yes" } },
      ...(by === ALDA ? { auth: seneschal } : {}),
    });
  return [seneschal, set(ALDA, 2, "Nursing"), set(DARA, 3, "Not listed")];
}

/** One small history that exercises every rule; role holders are qualified (ADR-020). */
export function scenarioEvents(): SignedEvent[] {
  const { steward, warden, marshal, wardenRevoked, forged } = roles();
  const seneschal = seneschalGrant();
  return [
    ...qualified(ALDA, BRAN, CATO),
    steward,
    warden,
    marshal,
    wardenRevoked,
    forged,
    ...reportEvents(warden, forged),
    ...otherEvents(marshal),
    ...skillEvents(seneschal),
    ...circleEvents({ seneschal, steward, warden, marshal }),
  ];
}

export const SCENARIO_ENTITIES = {
  REPORT,
  ERASED_REPORT,
  LATE_REPORT,
  SUMMONS,
};
