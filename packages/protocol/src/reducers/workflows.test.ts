import { expect, test } from "vitest";
import type { SignedEvent } from "../envelope.ts";
import { reduceEvents } from "../reduce.ts";
import { EVENT } from "../schemas.ts";
import { grantRole } from "../testing/circleEvents.ts";
import {
  BRAN,
  DARA,
  EDDA,
  entityId,
  type KeyedSpec,
  makeEvent,
  qualified,
  ROOT,
  reportFields,
} from "../testing/fixtures.ts";

const REPORT = entityId("workflow-report");
const CALL = entityId("workflow-call");
const warden = grantRole(ROOT, BRAN, "warden", 1);
const founding = [...qualified(BRAN), warden];

const step = (spec: KeyedSpec): SignedEvent =>
  makeEvent({ entity: REPORT, ...spec });

const submitted = step({
  type: EVENT.reportSubmitted,
  by: DARA,
  lamport: 2,
  fields: reportFields("Invented request"),
});
const review = step({
  type: EVENT.reportReviewStarted,
  by: BRAN,
  lamport: 3,
  auth: warden,
});
const info = (lamport: number, by = DARA) =>
  step({
    type: EVENT.reportInfoAdded,
    by,
    lamport,
    fields: { info: `Invented detail ${lamport}` },
  });
const withdrawn = (lamport: number, by = DARA) =>
  step({ type: EVENT.reportWithdrawn, by, lamport });

function reduced(...events: SignedEvent[]) {
  const state = reduceEvents([...founding, ...events], ROOT.publicKey);
  return { status: state.reports[REPORT]?.status, skipped: state.skipped };
}

test("unasked information is kept and leaves the state (ADR-021, decision 8)", () => {
  const early = info(3);
  expect(reduced(submitted, early)).toEqual({
    status: "submitted",
    skipped: {},
  });
  const during = info(4);
  expect(reduced(submitted, review, during)).toEqual({
    status: "in_review",
    skipped: {},
  });
});

test("asked information returns the Report to review", () => {
  const asked = step({
    type: EVENT.reportInfoRequested,
    by: BRAN,
    lamport: 4,
    auth: warden,
    fields: { question: "Which entrance?" },
  });
  expect(reduced(submitted, review, asked, info(5)).status).toBe("in_review");
});

test("the creator withdraws before a decision, and nothing follows", () => {
  expect(reduced(submitted, withdrawn(3)).status).toBe("withdrawn");
  expect(reduced(submitted, review, withdrawn(4)).status).toBe("withdrawn");
  const late = step({
    type: EVENT.reportQualified,
    by: BRAN,
    lamport: 5,
    auth: warden,
    fields: { call: CALL },
  });
  const after = reduced(submitted, review, withdrawn(4), late, info(6));
  expect(after.status).toBe("withdrawn");
  expect(Object.values(after.skipped)).toEqual(["superseded", "superseded"]);
});

test("a decided Report cannot be withdrawn", () => {
  const qualifiedStep = step({
    type: EVENT.reportQualified,
    by: BRAN,
    lamport: 4,
    auth: warden,
    fields: { call: CALL },
  });
  const late = withdrawn(5);
  const state = reduced(submitted, review, qualifiedStep, late);
  expect(state.status).toBe("qualified");
  expect(state.skipped[late.id]).toBe("superseded");
});

test("only the creator adds information or withdraws", () => {
  const strangerInfo = info(3, EDDA);
  const strangerWithdraws = withdrawn(4, EDDA);
  const wardenWithdraws = withdrawn(5, BRAN);
  const state = reduced(
    submitted,
    strangerInfo,
    strangerWithdraws,
    wardenWithdraws,
  );
  expect(state.status).toBe("submitted");
  expect(state.skipped).toEqual({
    [strangerInfo.id]: "unauthorized",
    [strangerWithdraws.id]: "unauthorized",
    [wardenWithdraws.id]: "unauthorized",
  });
});
