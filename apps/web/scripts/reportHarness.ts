// What the Report evidence run plays from outside the browser, with the published
// test keys: a recognized Chapter that covers one of the form's areas, Bran as its
// Warden and Steward. The scripted flood is in reportFlood.ts.
import {
  AREA_PRECISION,
  EVENT,
  encodeCell,
  type Hex,
  INVITE_VALIDITY_MS,
  type KeyPair,
  membershipEntity,
  ORDER_SCOPE,
  parseEvent,
  type SignedEvent,
  signInvite,
} from "@gallants/protocol";
import { ALDA, BRAN, EDDA, entityId } from "@gallants/protocol/testing";
import { HttpTransport } from "@gallants/store";
import { inviteCode } from "../src/circles/circleEvents.ts";
import { PLACES } from "../src/fixtures.ts";
import { REPORT_STEP_VISIBILITY } from "../src/reports/reportEvents.ts";
import { push, signed } from "./circleHarness.ts";
import { orderSeed } from "./orderSeed.ts";

export const CHAPTER = { name: "Chapter of Old Town", emergency: "112" };
/** The area the Chapter covers, as the form lists it. */
export const AREA = PLACES[0];
/** Edda's key founds the Chapter: used here once, as a founding key is. */
export const SCOPE = `circle:${EDDA.publicKey}`;
const CIRCLE = "circle";
/** Bran's Steward grant sits here; an invite's joiner writes after it. */
const STEWARD_LAMPORT = 4;

function inChapter(label: string, visibility: string = CIRCLE) {
  return {
    scope: SCOPE,
    entity: entityId(`report-chapter-${label}`),
    visibility,
  };
}

export function chapterCell(): string {
  if (AREA === undefined) throw new Error("the form lists no areas");
  return encodeCell(AREA, AREA_PRECISION);
}

/**
 * An invite code from Bran as Steward. A join by Circle code from a device that never
 * read the Chapter can sort before its Charter (Q-027); an invite carries the clock.
 */
function inviteFrom(steward: SignedEvent, label: string): string {
  const terms = {
    circle: EDDA.publicKey,
    grant: steward.id,
    lamport: STEWARD_LAMPORT,
    expires: Date.now() + INVITE_VALIDITY_MS,
    nonce: entityId(`report-chapter-invite-${label}`),
  };
  return inviteCode(signInvite(terms, BRAN.secretKey));
}

type Founded = { warden: SignedEvent; invite: string; wardenInvite: string };

/** Recognizes the Chapter and makes Bran its Warden and a Steward. */
export async function foundReportChapter(keep: string): Promise<Founded> {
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
  const steward = grant("steward", STEWARD_LAMPORT);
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
  await push(keep, EDDA, [grant("gallant", 2), warden, steward]);
  return {
    warden,
    invite: inviteFrom(steward, "member"),
    wardenInvite: inviteFrom(steward, "warden"),
  };
}

export function wardenReads(keep: string): Promise<SignedEvent[]> {
  return readsOf(keep, BRAN, SCOPE);
}

/** Every event of `scope` the Keep serves `by`, page by page. */
export async function readsOf(
  keep: string,
  by: KeyPair,
  scope: string,
): Promise<SignedEvent[]> {
  const transport = new HttpTransport(keep, by);
  const events: SignedEvent[] = [];
  for (let cursor: string | null = null; ; ) {
    const page = await transport.pull(scope, cursor);
    for (const input of page.events) {
      const event = parseEvent(input);
      if (event === null) throw new Error("the Keep served a malformed event");
      events.push(event);
    }
    if (!page.more) return events;
    cursor = page.cursor;
  }
}

export const describes = (description: string) => (event: SignedEvent) => {
  const fields = event.payload?.fields;
  return (
    event.header.type === EVENT.reportSubmitted &&
    typeof fields === "object" &&
    fields !== null &&
    !Array.isArray(fields) &&
    fields.description === description
  );
};

/** How many Reports with this description the Warden is served. */
export async function reportsOnKeep(
  keep: string,
  description: string,
): Promise<number> {
  return (await wardenReads(keep)).filter(describes(description)).length;
}

/** Bran starts the review of the one Report with this description and asks a question. */
export async function wardenAsks(
  keep: string,
  warden: SignedEvent,
  description: string,
  question: string,
): Promise<Hex> {
  const events = await wardenReads(keep);
  const report = events.find(describes(description));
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
