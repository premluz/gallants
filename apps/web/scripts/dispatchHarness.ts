// What the dispatch evidence run plays from outside the browser (TEST-016, TEST-026):
// Bran qualifies a Visitor's Report into a Call, and members with no browser join,
// show a card and answer a Summons by script.
import {
  AREA_FIELD,
  CRAFT_FIELD_PREFIX,
  callFormOf,
  cardEntity,
  derivePersonaKeys,
  EVENT,
  generateRootSecret,
  type Hex,
  type KeyPair,
  membershipEntity,
  parseEvent,
  reduceEvents,
  type SignedEvent,
} from "@gallants/protocol";
import { BRAN, entityId } from "@gallants/protocol/testing";
import { HttpTransport } from "@gallants/store";
import { randomId } from "../src/account/profileEvent.ts";
import { CALL_VISIBILITY } from "../src/intake/intakeService.ts";
import { ORDER_ROOT_KEY } from "../src/order.ts";
import {
  REPORT_STEP_VISIBILITY,
  submittedEvent,
} from "../src/reports/reportEvents.ts";
import { push, signed } from "./circleHarness.ts";
import { reportOnKeep, scriptedForm, visitorReports } from "./intakeHarness.ts";
import { chapterCell, SCOPE, wardenReads } from "./reportHarness.ts";

const CIRCLE = "circle";
const SUMMONS_VISIBILITY = "role:marshal+participants";
const CRAFT = "shopping";
const REPORT = { visibility: REPORT_STEP_VISIBILITY };
/** Marshals read the qualification too (ADR-024). */
const FOR_MARSHALS = { visibility: `${REPORT_STEP_VISIBILITY}+role:marshal` };

const topOf = (events: readonly SignedEvent[]) =>
  Math.max(...events.map((event) => event.header.lamport));

const CONTACT = "Knock twice";

/** A Visitor reports, Bran qualifies: returns the reporter's code and the Call. */
export async function openCallFor(
  keep: string,
  warden: SignedEvent,
  description: string,
): Promise<{ code: string; call: Hex }> {
  const code = await visitorReports(keep, { description, contact: CONTACT });
  return { code, call: await qualified(keep, warden, description) };
}

/**
 * The same from a member's Report, which has no private link. A Keep allows one
 * address few Visitor Reports an hour, and the run's other parts need those.
 */
export async function openMemberCallFor(
  keep: string,
  warden: SignedEvent,
  description: string,
  openedAt: number = Date.now(),
): Promise<Hex> {
  const form = scriptedForm({ description, contact: CONTACT });
  const fresh = { now: Date.now(), id: randomId };
  await push(keep, BRAN, [submittedEvent(BRAN, SCOPE, form, fresh)]);
  return qualified(keep, warden, description, openedAt);
}

/**
 * Bran qualifies the Report with this description into a Call for Aid. A Call counts
 * as open since its opening event's own time, so a waiting Call is opened in the past.
 */
async function qualified(
  keep: string,
  warden: SignedEvent,
  description: string,
  openedAt: number = Date.now(),
): Promise<Hex> {
  const report = (await reportOnKeep(keep, description)).header.entity;
  const log = await wardenReads(keep);
  const assessed = reduceEvents(log, ORDER_ROOT_KEY).reportRecords[report];
  if (assessed === undefined) throw new Error("the Report was not reduced");
  const call = entityId(`dispatch-call-${description}`);
  const top = topOf(log);
  const by = (type: string, after: number, payload: object, on = REPORT) =>
    signed(
      BRAN,
      { scope: SCOPE, entity: report, ...on },
      { type, lamport: top + after, auth: warden.id },
      { ...payload },
      openedAt,
    );
  const fields = callFormOf(assessed.fields);
  const opened = { entity: call, visibility: CALL_VISIBILITY };
  await push(keep, BRAN, [
    by(EVENT.reportReviewStarted, 1, {}),
    by(EVENT.reportQualified, 2, { call }, FOR_MARSHALS),
    by(EVENT.callOpened, 3, { report, fields }, opened),
  ]);
  return call;
}

/** A member with no browser: joins the open Chapter and shows a card. Invented. */
export async function scriptedMember(
  keep: string,
  name: string,
): Promise<KeyPair> {
  const by = derivePersonaKeys(generateRootSecret()).named;
  const top = topOf(await wardenReads(keep));
  const fields = {
    name,
    [AREA_FIELD]: chapterCell(),
    [`${CRAFT_FIELD_PREFIX}${CRAFT}`]: "capable",
  };
  await push(keep, by, [
    signed(
      by,
      {
        scope: SCOPE,
        entity: membershipEntity(SCOPE, by.publicKey),
        visibility: CIRCLE,
      },
      { type: EVENT.membershipJoined, lamport: top + 1, auth: null },
      { visor: "named" },
    ),
  ]);
  await push(keep, by, [
    signed(
      by,
      {
        scope: SCOPE,
        entity: cardEntity(SCOPE, by.publicKey),
        visibility: CIRCLE,
      },
      { type: EVENT.profileSet, lamport: top + 2, auth: null },
      { fields },
    ),
  ]);
  return by;
}

/** The Chapter's events as the Keep serves them to `reader`. */
export async function servedTo(
  keep: string,
  reader: KeyPair,
): Promise<SignedEvent[]> {
  const transport = new HttpTransport(keep, reader);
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

/** The member's Summons to `call`, as their own device would reduce it. */
export async function summonsOf(keep: string, member: KeyPair, call: Hex) {
  const state = reduceEvents(await servedTo(keep, member), ORDER_ROOT_KEY);
  const found = Object.entries(state.summonses).find(
    ([, summons]) =>
      summons.call === call && summons.subject === member.publicKey,
  );
  if (found === undefined) throw new Error("the member was served no Summons");
  const [entity, summons] = found;
  return { entity, ...summons };
}

/** The scripted member accepts, releasing no contact. */
export async function acceptByScript(keep: string, member: KeyPair, call: Hex) {
  const { entity } = await summonsOf(keep, member, call);
  const top = topOf(await servedTo(keep, member));
  const accepted = signed(
    member,
    { scope: SCOPE, entity, visibility: SUMMONS_VISIBILITY },
    { type: EVENT.summonsAccepted, lamport: top + 1, auth: null },
    {},
  );
  await push(keep, member, [accepted]);
}

/** Deeds as every member of the Chapter reads them, by Gallant. */
export async function deedsOnKeep(keep: string): Promise<Hex[]> {
  const { deeds } = reduceEvents(await wardenReads(keep), ORDER_ROOT_KEY);
  return Object.values(deeds).map((deed) => deed.gallant);
}
