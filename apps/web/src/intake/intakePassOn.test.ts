// A Warden passes a Report on to another Chapter (ADR-022, decision 7), as the device
// writes it before any sync. Everyone here is invented.
import {
  circleScopeOf,
  EVENT,
  ORDER_SCOPE,
  verifyEvent,
} from "@gallants/protocol";
import {
  ALDA,
  CIRCLE,
  DARA,
  EDDA,
  entityId,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { circleCode } from "../circles/circleEvents.ts";
import { REPORT_STEP_VISIBILITY } from "../reports/reportEvents.ts";
import { SEED } from "../reports/testing/chapterSeed.ts";
import { NotAChapter } from "./intakeService.ts";
import { FORM, member } from "./testing/wardenDevice.ts";

/** A second Chapter the Order recognizes, which the Warden never joined. */
const OTHER = DARA.publicKey;
const [seneschal] = SEED;
if (seneschal === undefined) throw new Error("the seed has no Seneschal");
const otherRecognized = makeEvent({
  type: EVENT.circleRecognized,
  by: ALDA,
  entity: entityId("second-recognition"),
  lamport: 3,
  scope: ORDER_SCOPE,
  auth: seneschal,
  fields: { circle: OTHER, kind: "chapter" },
});

test("a Report is passed on by a transfer and a copy that names its reporter", async () => {
  const device = await member(true);
  device.events.push(otherRecognized);
  const report = await device.reports.submit(CIRCLE, FORM);
  await device.intake.startReview(CIRCLE, report);
  await device.intake.assess(CIRCLE, report, {
    place: "6 Invented Lane, Larkmere",
    urgency: "high",
    note: "Lives across the river, in the other Chapter",
  });
  await device.intake.passOn(CIRCLE, report, circleCode("chapter", OTHER));

  const original = await device.one(report);
  expect(original).toMatchObject({ status: "transferred" });
  expect(original.moved?.to).toBe(OTHER);
  const copy = device.events.find(
    ({ header }) =>
      header.type === EVENT.reportSubmitted &&
      header.scope === circleScopeOf(OTHER),
  );
  expect(copy?.header).toMatchObject({
    entity: original.moved?.as,
    author: device.me,
    visibility: REPORT_STEP_VISIBILITY,
  });
  // The form as assessed, without the Wardens' marks and note.
  expect(copy?.payload).toMatchObject({
    fields: { ...FORM, place: "6 Invented Lane, Larkmere" },
    origin: `${CIRCLE}#${report}`,
    reporter: device.me,
  });
  expect(JSON.stringify(copy?.payload)).not.toMatch(/across the river|high/);
  expect(verifyEvent(copy).status).toBe("valid");
  expect(device.syncs).toEqual([]);
});

test("a code that is no other recognized Chapter passes nothing on", async () => {
  const device = await member(true);
  device.events.push(otherRecognized);
  const report = await device.reports.submit(CIRCLE, FORM);
  await device.intake.startReview(CIRCLE, report);
  const before = device.events.length;
  const refused = [
    "not a code",
    // Nobody recognized this one.
    circleCode("chapter", EDDA.publicKey),
    // The Report's own Chapter.
    circleCode("chapter", ROOT.publicKey),
  ];
  for (const code of refused) {
    await expect(device.intake.passOn(CIRCLE, report, code)).rejects.toThrow(
      NotAChapter,
    );
  }
  expect(device.events).toHaveLength(before);
  expect((await device.one(report)).status).toBe("in_review");
});
