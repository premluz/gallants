import { expect, test } from "vitest";
import { EVENT } from "../schemas.ts";
import {
  BRAN,
  DARA,
  entityId,
  type KeyedSpec,
  makeEvent,
  reportFields,
} from "../testing/fixtures.ts";
import { verifyEvent } from "../verify.ts";
import { drawReportKey, reportCodeOf, reportKeyFromCode } from "./reportKey.ts";
import { reportAsServed } from "./served.ts";

const REPORT = entityId("served");
const step = (spec: KeyedSpec) => makeEvent({ entity: REPORT, ...spec });

const submitted = step({
  type: EVENT.reportSubmitted,
  by: DARA,
  lamport: 1,
  fields: reportFields("Invented request"),
});
const review = step({ type: EVENT.reportReviewStarted, by: BRAN, lamport: 2 });
const asked = step({
  type: EVENT.reportInfoRequested,
  by: BRAN,
  lamport: 3,
  fields: { question: "Which entrance?" },
});
const answered = step({
  type: EVENT.reportInfoAdded,
  by: DARA,
  lamport: 4,
  fields: { info: "The green door" },
});

test("a creator reads the state and the log without the Circle's grants", () => {
  // Served out of order, with a copy and another entity's event among them.
  const other = makeEvent({
    type: EVENT.reportSubmitted,
    by: BRAN,
    entity: entityId("someone-elses"),
    lamport: 1,
    fields: reportFields("Another invented request"),
  });
  const served = [answered, other, review, submitted, asked, review];
  expect(reportAsServed(served, REPORT)).toEqual({
    status: "in_review",
    steps: [
      {
        id: submitted.id,
        type: EVENT.reportSubmitted,
        author: DARA.publicKey,
        at: 0,
        text: null,
        changes: null,
      },
      {
        id: review.id,
        type: EVENT.reportReviewStarted,
        author: BRAN.publicKey,
        at: 0,
        text: null,
        changes: null,
      },
      {
        id: asked.id,
        type: EVENT.reportInfoRequested,
        author: BRAN.publicKey,
        at: 0,
        text: "Which entrance?",
        changes: null,
      },
      {
        id: answered.id,
        type: EVENT.reportInfoAdded,
        author: DARA.publicKey,
        at: 0,
        text: "The green door",
        changes: null,
      },
    ],
    moved: null,
  });
});

test("a step the machine does not allow is left out of the log", () => {
  const early = step({
    type: EVENT.reportQualified,
    by: BRAN,
    lamport: 2,
    fields: { call: entityId("served-call") },
  });
  const read = reportAsServed([submitted, early], REPORT);
  expect(read?.status).toBe("submitted");
  expect(read?.steps).toHaveLength(1);
});

test("nothing served means no Report", () => {
  expect(reportAsServed([review], REPORT)).toBeNull();
  expect(reportAsServed([], REPORT)).toBeNull();
});

test("a status code is the report key, and only a whole key is one", () => {
  const key = drawReportKey();
  expect(reportKeyFromCode(` ${reportCodeOf(key).toUpperCase()}\n`)).toEqual(
    key,
  );
  expect(drawReportKey().secretKey).not.toBe(key.secretKey);
  expect(reportKeyFromCode("not a code")).toBeNull();
  expect(reportKeyFromCode(key.secretKey.slice(2))).toBeNull();
  const signed = makeEvent({
    type: EVENT.reportSubmitted,
    by: key,
    entity: REPORT,
    lamport: 1,
    visibility: "role:warden+participants",
    fields: reportFields("Invented request"),
  });
  expect(verifyEvent(signed).status).toBe("valid");
});

test("a transferred Report tells its reader where to follow it (ADR-022)", () => {
  const moved = { to: BRAN.publicKey, as: entityId("served-copy") };
  const transferred = step({
    type: EVENT.reportTransferred,
    by: BRAN,
    lamport: 3,
    fields: moved,
  });
  const read = reportAsServed([submitted, review, transferred], REPORT);
  expect(read?.status).toBe("transferred");
  expect(read?.moved).toEqual(moved);
  expect(read?.steps.at(-1)?.text).toBeNull();
});
