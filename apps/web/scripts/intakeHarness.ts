// What the intake evidence run plays from outside the browser (TEST-014): the founder
// makes the browser's member a Warden, Visitors report by script, and Bran passes one
// Report to a second Chapter founded with Dara's key.
import {
  circleScopeOf,
  EVENT,
  type Hex,
  ORDER_SCOPE,
  parseEvent,
  type ReportForm,
  reduceEvents,
  reportKeyFromCode,
  type SignedEvent,
} from "@gallants/protocol";
import { ALDA, BRAN, DARA, EDDA, entityId } from "@gallants/protocol/testing";
import { HttpTransport } from "@gallants/store";
import { isWaiting } from "../src/intake/intakeQueue.ts";
import { ORDER_ROOT_KEY } from "../src/order.ts";
import { REPORT_STEP_VISIBILITY } from "../src/reports/reportEvents.ts";
import { submitVisitorReport } from "../src/reports/visitorReports.ts";
import { push, signed } from "./circleHarness.ts";
import { orderSeed } from "./orderSeed.ts";
import { scriptDeps } from "./reportFlood.ts";
import { chapterCell, describes, SCOPE, wardenReads } from "./reportHarness.ts";

const CIRCLE = "circle";
/** The Chapter a Report is passed to. It covers no area, so no Report routes to it. */
const SECOND = circleScopeOf(DARA.publicKey);
const SECOND_CHARTER = { name: "Chapter of New Bridge", join: "invite" };

const topOf = (events: SignedEvent[]) =>
  Math.max(...events.map((event) => event.header.lamport));

/** How many Reports the Chapter's first Warden is served that still wait. */
export async function waitingOnKeep(keep: string): Promise<number> {
  const { reports } = reduceEvents(await wardenReads(keep), ORDER_ROOT_KEY);
  return Object.values(reports).filter(isWaiting).length;
}

/** The keys that have joined the Chapter, as its Warden is served them. */
export async function joinedKeys(keep: string): Promise<Hex[]> {
  return (await wardenReads(keep))
    .filter((event) => event.header.type === EVENT.membershipJoined)
    .map((event) => event.header.author);
}

/** The founding key gives a member Gallant status and a role in the Chapter. */
export async function grantWithStatus(
  keep: string,
  member: Hex,
  role: "warden" | "steward" | "marshal",
): Promise<void> {
  const top = topOf(await wardenReads(keep));
  const grant = (granted: string, lamport: number) =>
    signed(
      EDDA,
      {
        scope: SCOPE,
        entity: entityId(`grant-${granted}-${member}`),
        visibility: CIRCLE,
      },
      { type: EVENT.roleGranted, lamport, auth: null },
      { grantee: member, role: granted },
    );
  await push(keep, EDDA, [grant("gallant", top + 1), grant(role, top + 2)]);
}

type Said = { description: string; contact: string };
export const scriptedForm = (report: Said): ReportForm => ({
  subject: "other",
  subject_knows: "yes",
  craft: "shopping",
  place: "7 Invented Lane",
  cell: chapterCell(),
  when: "now",
  ...report,
});

/** A Visitor's Report sent by script; returns its status code. */
export async function visitorReports(
  keep: string,
  report: Said,
): Promise<string> {
  const form = scriptedForm(report);
  const sent = await submitVisitorReport(form, SCOPE, scriptDeps(keep));
  if (sent.kind !== "sent") throw new Error(`refused: ${sent.reason}`);
  return sent.code;
}

/** The Report with this description as first written, as the Warden is served it. */
export async function reportOnKeep(
  keep: string,
  description: string,
): Promise<SignedEvent> {
  const report = (await wardenReads(keep)).find(describes(description));
  if (report === undefined) throw new Error(`no Report: ${description}`);
  return report;
}

/** Every event about one entity, or naming it as a Call's Report. */
export async function eventsAbout(
  keep: string,
  entity: Hex,
): Promise<SignedEvent[]> {
  return (await wardenReads(keep)).filter(
    (event) =>
      event.header.entity === entity || event.payload?.report === entity,
  );
}

async function foundSecondChapter(keep: string): Promise<void> {
  const [seneschal] = orderSeed();
  if (seneschal === undefined)
    throw new Error("the Order seed has no Seneschal");
  const recognition = signed(
    ALDA,
    {
      scope: ORDER_SCOPE,
      entity: entityId("intake-second-chapter"),
      visibility: "order",
    },
    { type: EVENT.circleRecognized, lamport: 3, auth: seneschal.id },
    { circle: DARA.publicKey, kind: "chapter" },
  );
  await push(keep, ALDA, [recognition]);
  const charter = signed(
    DARA,
    {
      scope: SECOND,
      entity: entityId("intake-second-charter"),
      visibility: CIRCLE,
    },
    { type: EVENT.charterSet, lamport: 1, auth: null },
    { fields: SECOND_CHARTER },
  );
  await push(keep, DARA, [charter]);
}

/**
 * Bran passes the Report made with `code` to the second Chapter (ADR-022, decision 7)
 * and returns the copy, still to be delivered, so the run can look in between.
 */
export async function passOn(
  keep: string,
  warden: SignedEvent,
  code: string,
): Promise<SignedEvent> {
  const reporter = reportKeyFromCode(code)?.publicKey;
  if (reporter === undefined) throw new Error("not a status code");
  await foundSecondChapter(keep);
  const events = await wardenReads(keep);
  const original = events.find(
    ({ header }) =>
      header.type === EVENT.reportSubmitted && header.author === reporter,
  );
  if (original === undefined) throw new Error("the Report is not on the Keep");
  const top = topOf(events);
  const copy = entityId("intake-passed-on");
  const where = {
    scope: SCOPE,
    entity: original.header.entity,
    visibility: REPORT_STEP_VISIBILITY,
  };
  const by = (type: string, lamport: number, payload = {}) =>
    signed(BRAN, where, { type, lamport, auth: warden.id }, payload);
  await push(keep, BRAN, [
    by(EVENT.reportReviewStarted, top + 1),
    by(EVENT.reportTransferred, top + 2, { to: DARA.publicKey, as: copy }),
  ]);
  return signed(
    BRAN,
    { scope: SECOND, entity: copy, visibility: REPORT_STEP_VISIBILITY },
    { type: EVENT.reportSubmitted, lamport: 2, auth: null },
    {
      fields: original.payload?.fields ?? {},
      origin: `${SCOPE}#${original.header.entity}`,
      reporter,
    },
  );
}

export const deliver = (keep: string, copy: SignedEvent) =>
  push(keep, BRAN, [copy]);

/** The copy's steps in the second Chapter, by type, as its reporter is served them. */
export async function copySteps(
  keep: string,
  code: string,
  copy: SignedEvent,
): Promise<string[]> {
  const reporter = reportKeyFromCode(code);
  if (reporter === null) throw new Error("not a status code");
  const transport = new HttpTransport(keep, reporter);
  const { events } = await transport.pull(copy.header.scope, null);
  return events
    .map((input) => parseEvent(input))
    .filter((event) => event?.header.entity === copy.header.entity)
    .map((event) => event?.header.type ?? "malformed");
}
