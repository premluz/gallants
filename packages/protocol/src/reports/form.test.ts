import { expect, test } from "vitest";
import { EVENT } from "../schemas.ts";
import {
  DARA,
  entityId,
  makeEvent,
  reportFields,
} from "../testing/fixtures.ts";
import { verifyEvent } from "../verify.ts";
import { isReportForm, REPORT_REQUIRED } from "./form.ts";

const complete = reportFields("An invented neighbour needs shopping").fields;

function submitted(fields: unknown) {
  return makeEvent({
    type: EVENT.reportSubmitted,
    by: DARA,
    entity: entityId("form"),
    lamport: 1,
    visibility: "role:warden+participants",
    fields: { fields: fields as never },
  });
}

test("a complete form is a Report payload, with or without optional fields", () => {
  expect(isReportForm(complete)).toBe(true);
  expect(
    isReportForm({ ...(complete as object), notes: "Third floor, no lift" }),
  ).toBe(true);
  expect(verifyEvent(submitted(complete)).status).toBe("valid");
});

test.each(REPORT_REQUIRED)("a form without %s is refused", (field) => {
  const { [field]: _gone, ...rest } = complete as Record<string, string>;
  expect(isReportForm(rest)).toBe(false);
  expect(isReportForm({ ...rest, [field]: "  " })).toBe(false);
  expect(verifyEvent(submitted(rest)).status).toBe("rejected");
});

test("choices outside their lists, a bad cell and non-text values are refused", () => {
  const form = complete as Record<string, string>;
  expect(isReportForm({ ...form, subject: "everyone" })).toBe(false);
  expect(isReportForm({ ...form, when: "someday" })).toBe(false);
  expect(isReportForm({ ...form, cell: "Mill End" })).toBe(false);
  expect(isReportForm({ ...form, notes: 3 })).toBe(false);
  expect(isReportForm("a summary")).toBe(false);
});
