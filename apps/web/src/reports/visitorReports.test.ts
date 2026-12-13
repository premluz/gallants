// A Visitor's Report end to end against a real Keep on loopback (ADR-021): the client
// side of TEST-013 without a screen.
import {
  DEFAULT_INTAKE,
  type LocalKeep,
  startLocalKeep,
} from "@gallants/keep/testing";
import {
  circleScopeOf,
  EVENT,
  type Hex,
  ORDER_SCOPE,
  type ReportForm,
  reportKeyFromCode,
  workStamp,
} from "@gallants/protocol";
import {
  ALDA,
  BRAN,
  CIRCLE,
  EDDA,
  entityId,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import { fetchCoverage, HttpTransport } from "@gallants/store";
import { afterEach, expect, test } from "vitest";
import { REPORT_STEP_VISIBILITY } from "./reportEvents.ts";
import {
  codeFromHash,
  isReportRoute,
  REPORT_ROUTE,
  statusLinkOf,
} from "./statusLink.ts";
import { CELL, SEED, seneschal, warden } from "./testing/chapterSeed.ts";
import {
  addInformation,
  followReport,
  NotAStatusCode,
  submitVisitorReport,
  type VisitorDeps,
  withdrawReport,
} from "./visitorReports.ts";

const NOW = 1_800_000_000_000;

const FORM: ReportForm = {
  subject: "other",
  subject_knows: "yes",
  craft: "shopping",
  description: "A weekly shop for an invented neighbour",
  place: "4 Invented Lane, Larkmere",
  cell: CELL,
  when: "now",
  contact: "Knock at the green door",
};

const open: LocalKeep[] = [];
afterEach(() => {
  for (const keep of open.splice(0)) keep.close();
});

async function setup(): Promise<VisitorDeps> {
  // Little work: a real stamp is random in length and belongs in the evidence run.
  const keep = await startLocalKeep(ROOT.publicKey, SEED, {
    ...DEFAULT_INTAKE,
    bits: 8,
  });
  open.push(keep);
  let drawn = 0;
  const id = (): Hex => {
    drawn += 1;
    return entityId(`visitor-${drawn}`);
  };
  return {
    keep: keep.url,
    order: ROOT.publicKey,
    now: () => NOW,
    id,
    work: async ({ salt, eventId, bits }) => workStamp(salt, eventId, bits),
  };
}

/** A Warden's step on the Report, pushed as Bran's device would. */
async function wardenStep(
  deps: VisitorDeps,
  entity: Hex,
  type: string,
  lamport: number,
  fields: Record<string, string> = {},
): Promise<void> {
  const event = makeEvent({
    type,
    by: BRAN,
    entity,
    lamport,
    auth: warden,
    visibility: REPORT_STEP_VISIBILITY,
    fields,
  });
  const [outcome] = await new HttpTransport(deps.keep, BRAN).push([event]);
  expect(outcome?.status).toBe("accepted");
}

test("TEST-013 (client): submit, follow by code, answer a question, withdraw", async () => {
  const deps = await setup();
  const { chapters } = await fetchCoverage(deps.keep, CELL);
  expect(chapters).toEqual([
    { scope: CIRCLE, name: "Larkmere", intake: "public", emergency: "112" },
  ]);

  const sent = await submitVisitorReport(FORM, CIRCLE, deps);
  if (sent.kind !== "sent") throw new Error(`refused: ${sent.reason}`);
  const first = await followReport(sent.code, deps);
  expect(first?.status).toBe("submitted");
  expect(first?.place.scope).toBe(CIRCLE);
  const entity = first?.place.entity ?? "";

  await wardenStep(deps, entity, EVENT.reportReviewStarted, 5);
  await wardenStep(deps, entity, EVENT.reportInfoRequested, 6, {
    question: "Which entrance?",
  });
  const asked = await followReport(sent.code, deps);
  expect(asked?.status).toBe("needs_info");
  expect(asked?.steps.at(-1)).toMatchObject({ text: "Which entrance?" });

  expect(await addInformation(sent.code, "The green door", deps)).toEqual(sent);
  const answered = await followReport(sent.code, deps);
  expect(answered?.status).toBe("in_review");
  expect(answered?.steps.map((step) => step.type)).toEqual([
    EVENT.reportSubmitted,
    EVENT.reportReviewStarted,
    EVENT.reportInfoRequested,
    EVENT.reportInfoAdded,
  ]);

  expect(await withdrawReport(sent.code, deps)).toEqual(sent);
  expect((await followReport(sent.code, deps))?.status).toBe("withdrawn");
  // Withdrawn is final: a second withdrawal changes nothing on the Keep or here.
  await withdrawReport(sent.code, deps);
  expect((await followReport(sent.code, deps))?.steps).toHaveLength(5);
});

test("another reporter's code shows only that reporter's Report", async () => {
  const deps = await setup();
  const mine = await submitVisitorReport(FORM, CIRCLE, deps);
  const theirs = await submitVisitorReport(
    {
      ...FORM,
      contact: "Ring the top bell",
      description: "A lift to the clinic",
    },
    CIRCLE,
    deps,
  );
  if (mine.kind !== "sent" || theirs.kind !== "sent") {
    throw new Error("a Report was refused");
  }
  expect(mine.code).not.toBe(theirs.code);
  const a = await followReport(mine.code, deps);
  const b = await followReport(theirs.code, deps);
  expect(a?.place.entity).not.toBe(b?.place.entity);
  expect(a?.steps).toHaveLength(1);
  expect(b?.steps).toHaveLength(1);
});

test("a refusal by the Keep is reported with its reason, and no code is given", async () => {
  const deps = await setup();
  const lazy: VisitorDeps = {
    ...deps,
    work: async ({ salt }) => ({ salt, counter: -1 }),
  };
  expect(await submitVisitorReport(FORM, CIRCLE, lazy)).toEqual({
    kind: "refused",
    reason: "stamp_invalid",
  });
});

test("a code no Report was made with finds nothing; a non-code is an error", async () => {
  const deps = await setup();
  expect(await followReport("ab".repeat(32), deps)).toBeNull();
  expect(await withdrawReport("ab".repeat(32), deps)).toEqual({
    kind: "refused",
    reason: "no_report",
  });
  await expect(followReport("green door", deps)).rejects.toThrow(
    NotAStatusCode,
  );
});

test("the status link keeps the code in the fragment", () => {
  const code = "cd".repeat(32);
  const link = statusLinkOf("https://gallants.example/app/#/report", code);
  expect(link).toBe(`https://gallants.example/app/#/report/${code}`);
  const { hash, pathname, search } = new URL(link);
  expect(`${pathname}${search}`).toBe("/app/");
  expect(codeFromHash(hash)).toBe(code);
  expect(isReportRoute(hash)).toBe(true);
  expect(codeFromHash(REPORT_ROUTE)).toBeNull();
  expect(isReportRoute(REPORT_ROUTE)).toBe(true);
  expect(isReportRoute("")).toBe(false);
  expect(isReportRoute("#/reports")).toBe(false);
});

test("ADR-022 (client): the code follows a Report passed to another Chapter", async () => {
  const deps = await setup();
  const second = circleScopeOf(EDDA.publicKey);
  const founded = [
    makeEvent({
      type: EVENT.circleRecognized,
      by: ALDA,
      entity: entityId("recognition-second"),
      lamport: 3,
      scope: ORDER_SCOPE,
      auth: seneschal,
      fields: { circle: EDDA.publicKey, kind: "chapter" },
    }),
    makeEvent({
      type: EVENT.charterSet,
      by: EDDA,
      entity: entityId("charter-second"),
      lamport: 1,
      scope: second,
      fields: { fields: { name: "Second Mill", join: "invite" } },
    }),
  ];
  const seeded = await new HttpTransport(deps.keep, EDDA).push(founded);
  expect(seeded.map((outcome) => outcome.status)).toEqual([
    "accepted",
    "accepted",
  ]);
  const sent = await submitVisitorReport(FORM, CIRCLE, deps);
  if (sent.kind !== "sent") throw new Error(`refused: ${sent.reason}`);
  const original = (await followReport(sent.code, deps))?.place.entity;
  if (original === undefined) throw new Error("the Report was not served");
  const copy = entityId("passed-on-copy");
  await wardenStep(deps, original, EVENT.reportReviewStarted, 2);
  await wardenStep(deps, original, EVENT.reportTransferred, 3, {
    to: EDDA.publicKey,
    as: copy,
  });
  // The copy has not arrived: the reader is told the Report was passed on.
  const between = await followReport(sent.code, deps);
  expect(between?.status).toBe("transferred");
  expect(between?.place.scope).toBe(CIRCLE);

  const reporter = reportKeyFromCode(sent.code)?.publicKey ?? "";
  const copied = makeEvent({
    type: EVENT.reportSubmitted,
    by: BRAN,
    entity: copy,
    lamport: 2,
    scope: second,
    visibility: REPORT_STEP_VISIBILITY,
    fields: { fields: FORM, origin: `${CIRCLE}#${original}`, reporter },
  });
  const [arrived] = await new HttpTransport(deps.keep, BRAN).push([copied]);
  expect(arrived).toEqual({ id: copied.id, status: "accepted" });
  const followed = await followReport(sent.code, deps);
  expect(followed?.status).toBe("submitted");
  expect(followed?.place).toMatchObject({ scope: second, entity: copy });

  expect((await withdrawReport(sent.code, deps)).kind).toBe("sent");
  const after = await followReport(sent.code, deps);
  expect(after?.status).toBe("withdrawn");
  expect(after?.place.scope).toBe(second);
});
