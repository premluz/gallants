import { isReportForm } from "@gallants/protocol";
import { expect, test } from "vitest";
import {
  EMPTY_REPORT,
  formOf,
  problemsOf,
  type ReportDraft,
} from "./reportDraft.ts";

const CELL = "gcwf5";
const FILLED: ReportDraft = {
  ...EMPTY_REPORT,
  craft: "shopping",
  description: " A weekly shop ",
  placeId: "larkmere-old-town",
  address: "4 Invented Lane",
  contact: "Knock at the green door",
};

test("an empty form names every missing answer", () => {
  expect([...problemsOf(EMPTY_REPORT)].sort()).toEqual([
    "address",
    "contact",
    "craft",
    "description",
    "placeId",
  ]);
  expect(formOf(EMPTY_REPORT, CELL)).toBeNull();
});

test("a filled form becomes a payload the protocol accepts, without empty fields", () => {
  const form = formOf(FILLED, CELL);
  expect(form).toEqual({
    subject: "self",
    craft: "shopping",
    description: "A weekly shop",
    place: "4 Invented Lane",
    cell: CELL,
    when: "now",
    contact: "Knock at the green door",
  });
  expect(isReportForm(form)).toBe(true);
  expect(formOf(FILLED, null)).toBeNull();
});

test("someone else, and a date, each ask one more question", () => {
  const other: ReportDraft = { ...FILLED, subject: "other", when: "by" };
  expect([...problemsOf(other)].sort()).toEqual(["subjectKnows", "whenDetail"]);
  const answered = { ...other, subjectKnows: "no", whenDetail: "Friday" };
  expect(formOf(answered, CELL)).toMatchObject({
    subject: "other",
    subject_knows: "no",
    when: "by",
    when_detail: "Friday",
  });
});

test("answers to questions no longer asked are not sent", () => {
  const changed: ReportDraft = {
    ...FILLED,
    subjectKnows: "yes",
    whenDetail: "Friday",
    notes: "  ",
  };
  const form = formOf(changed, CELL);
  expect(form).not.toHaveProperty("subject_knows");
  expect(form).not.toHaveProperty("when_detail");
  expect(form).not.toHaveProperty("notes");
});
