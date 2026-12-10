import { expect, test } from "vitest";
import type { JsonObject } from "../canonical.ts";
import { EVENT } from "../schemas.ts";
import {
  BRAN,
  callFields,
  entityId,
  makeEvent,
  reportFields,
} from "../testing/fixtures.ts";
import { verifyEvent } from "../verify.ts";
import { callFormOf, isAssessment, isCallForm } from "./qualification.ts";

const statusOf = (type: string, fields: JsonObject) =>
  verifyEvent(
    makeEvent({ type, by: BRAN, entity: entityId("form"), lamport: 1, fields }),
  ).status;

test("an assessment names at least one field and keeps choices within their lists", () => {
  expect(isAssessment({ urgency: "high", note: "Called back" })).toBe(true);
  expect(isAssessment({ place: "6 Invented Lane" })).toBe(true);
  expect(isAssessment({})).toBe(false);
  expect(isAssessment({ urgency: "now" })).toBe(false);
  expect(isAssessment({ sensitive: "maybe" })).toBe(false);
  expect(isAssessment({ gallants: "0" })).toBe(false);
  expect(isAssessment({ gallants: "21" })).toBe(false);
  expect(isAssessment({ gallants: "20" })).toBe(true);
  expect(isAssessment({ cell: "not a cell" })).toBe(false);
  expect(isAssessment({ urgency: 1 })).toBe(false);
});

test("a Call carries every field a Marshal needs", () => {
  const fields = callFields("Invented");
  expect(isCallForm(fields)).toBe(true);
  for (const field of Object.keys(fields)) {
    expect(isCallForm({ ...fields, [field]: " " }), field).toBe(false);
  }
  expect(isCallForm({ ...fields, urgency: "now" })).toBe(false);
});

test("the Call form is the assessed Report with defaults for unset marks", () => {
  const { fields } = reportFields("Invented");
  const plain = callFormOf(fields as Record<string, string>);
  expect(isCallForm(plain)).toBe(true);
  expect(plain).toMatchObject({
    crafts: "shopping",
    gallants: "1",
    urgency: "normal",
    sensitive: "no",
  });
  expect(plain.subject).toBeUndefined();
  const marked = callFormOf({
    ...(fields as Record<string, string>),
    crafts: "shopping driving",
    gallants: "2",
    urgency: "high",
    sensitive: "yes",
    reporter_contact: "An invented reporter",
  });
  expect(marked).toMatchObject({ crafts: "shopping driving", gallants: "2" });
  expect(marked.reporter_contact).toBeUndefined();
});

test("the envelope refuses the new payloads when malformed", () => {
  const call = entityId("call");
  expect(statusOf(EVENT.reportQualified, { call })).toBe("valid");
  expect(statusOf(EVENT.reportQualified, {})).toBe("rejected");
  expect(statusOf(EVENT.reportAssessed, { fields: { urgency: "high" } })).toBe(
    "valid",
  );
  expect(statusOf(EVENT.reportAssessed, { fields: {} })).toBe("rejected");
  expect(
    statusOf(EVENT.callOpened, { report: call, fields: callFields("x") }),
  ).toBe("valid");
  expect(statusOf(EVENT.callOpened, { report: call, fields: {} })).toBe(
    "rejected",
  );
  expect(
    statusOf(EVENT.reportTransferred, { to: BRAN.publicKey, as: call }),
  ).toBe("valid");
  expect(statusOf(EVENT.reportTransferred, { to: "nobody", as: call })).toBe(
    "rejected",
  );
  const copy = { ...reportFields("Invented"), origin: "circle:x#y" };
  expect(statusOf(EVENT.reportSubmitted, copy)).toBe("valid");
  expect(
    statusOf(EVENT.reportSubmitted, { ...copy, reporter: BRAN.publicKey }),
  ).toBe("valid");
  expect(statusOf(EVENT.reportSubmitted, { ...copy, reporter: "me" })).toBe(
    "rejected",
  );
});
