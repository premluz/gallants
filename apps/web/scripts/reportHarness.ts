// What the Report evidence run plays from outside the browser, with the published
// test keys: a recognized Chapter that covers one of the form's areas, Bran as its
// Warden, and a scripted flood of Reports (TEST-013).
import {
  AREA_PRECISION,
  EVENT,
  encodeCell,
  type Hex,
  membershipEntity,
  ORDER_SCOPE,
  parseEvent,
  type ReportForm,
  type SignedEvent,
  workStamp,
} from "@gallants/protocol";
import { ALDA, BRAN, EDDA, entityId } from "@gallants/protocol/testing";
import { HttpTransport } from "@gallants/store";
import { PLACES } from "../src/fixtures.ts";
import { REPORT_STEP_VISIBILITY } from "../src/reports/reportEvents.ts";
import { submitVisitorReport } from "../src/reports/visitorReports.ts";
import { push, signed } from "./circleHarness.ts";
import { orderSeed } from "./orderSeed.ts";

export const CHAPTER = { name: "Chapter of Old Town", emergency: "112" };
/** The area the Chapter covers, as the form lists it. */
export const AREA = PLACES[0];
/** Edda's key founds the Chapter: used here once, as a founding key is. */
const SCOPE = `circle:${EDDA.publicKey}`;
const CIRCLE = "circle";
const ID_BYTES = 16;

function inChapter(label: string, visibility: string = CIRCLE) {
  return {
    scope: SCOPE,
    entity: entityId(`report-chapter-${label}`),
    visibility,
  };
}

function chapterCell(): string {
  if (AREA === undefined) throw new Error("the form lists no areas");
  return encodeCell(AREA, AREA_PRECISION);
}

/** Recognizes the Chapter and makes Bran its Warden; returns Bran's grant. */
export async function foundReportChapter(keep: string): Promise<SignedEvent> {
  const [seneschal] = orderSeed();
  if (seneschal === undefined)
    throw new Error("the Order seed has no Seneschal");
  const recognition = signed(
    ALDA,
    {
      scope: ORDER_SCOPE,
      entity: entityId("report-chapter"),
      visibility: "order",
    },
    { type: EVENT.circleRecognized, lamport: 3, auth: seneschal.id },
    { circle: EDDA.publicKey, kind: "chapter" },
  );
  await push(keep, ALDA, [recognition]);
  const fields = { ...CHAPTER, join: "open", area: chapterCell() };
  const grant = (role: string, lamport: number) =>
    signed(
      EDDA,
      inChapter(`grant-${role}`),
      { type: EVENT.roleGranted, lamport, auth: null },
      { grantee: BRAN.publicKey, role },
    );
  const warden = grant("warden", 3);
  await push(keep, EDDA, [
    signed(
      EDDA,
      inChapter("charter"),
      { type: EVENT.charterSet, lamport: 1, auth: null },
      { fields },
    ),
  ]);
  const join = signed(
    BRAN,
    { ...inChapter("join"), entity: membershipEntity(SCOPE, BRAN.publicKey) },
    { type: EVENT.membershipJoined, lamport: 2, auth: null },
    { visor: "named" },
  );
  await push(keep, BRAN, [join]);
  await push(keep, EDDA, [grant("gallant", 2), warden]);
  return warden;
}

async function wardenReads(keep: string): Promise<SignedEvent[]> {
  const transport = new HttpTransport(keep, BRAN);
  const events: SignedEvent[] = [];
  for (let cursor: string | null = null; ; ) {
    const page = await transport.pull(SCOPE, cursor);
    for (const input of page.events) {
      const event = parseEvent(input);
      if (event === null) throw new Error("the Keep served a malformed event");
      events.push(event);
    }
    if (!page.more) return events;
    cursor = page.cursor;
  }
}

/** Bran starts the review of the one Report with this description and asks a question. */
export async function wardenAsks(
  keep: string,
  warden: SignedEvent,
  description: string,
  question: string,
): Promise<Hex> {
  const events = await wardenReads(keep);
  const report = events.find((event) => {
    const fields = event.payload?.fields;
    return (
      event.header.type === EVENT.reportSubmitted &&
      typeof fields === "object" &&
      fields !== null &&
      !Array.isArray(fields) &&
      fields.description === description
    );
  });
  if (report === undefined) throw new Error("the Warden was served no Report");
  const top = Math.max(...events.map((event) => event.header.lamport));
  const where = {
    scope: SCOPE,
    entity: report.header.entity,
    visibility: REPORT_STEP_VISIBILITY,
  };
  await push(keep, BRAN, [
    signed(
      BRAN,
      where,
      { type: EVENT.reportReviewStarted, lamport: top + 1, auth: warden.id },
      {},
    ),
    signed(
      BRAN,
      where,
      { type: EVENT.reportInfoRequested, lamport: top + 2, auth: warden.id },
      { question },
    ),
  ]);
  return report.header.entity;
}

/** The Report's steps as the Warden is served them, by type. */
export async function stepsOnKeep(
  keep: string,
  entity: Hex,
): Promise<string[]> {
  return (await wardenReads(keep))
    .filter((event) => event.header.entity === entity)
    .map((event) => event.header.type);
}

function randomId(): Hex {
  const bytes = crypto.getRandomValues(new Uint8Array(ID_BYTES));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

/** A script sends `count` Reports as fast as it can; returns each outcome. */
export async function flood(keep: string, count: number): Promise<string[]> {
  const outcomes: string[] = [];
  for (let n = 0; n < count; n += 1) {
    const form: ReportForm = {
      subject: "self",
      craft: "shopping",
      description: `Invented flood ${n}`,
      place: `${n} Invented Lane`,
      cell: chapterCell(),
      when: "now",
      contact: `Invented contact ${n}`,
    };
    const sent = await submitVisitorReport(form, SCOPE, {
      keep,
      now: Date.now,
      id: randomId,
      work: async ({ salt, eventId, bits }) => workStamp(salt, eventId, bits),
    });
    outcomes.push(sent.kind === "sent" ? "accepted" : sent.reason);
  }
  return outcomes;
}
