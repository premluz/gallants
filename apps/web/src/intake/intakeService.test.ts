// A Warden's steps as their device writes them, before any sync (ADR-022).
import {
  EVENT,
  generateRootSecret,
  type ReportForm,
  verifyEvent,
} from "@gallants/protocol";
import { CIRCLE, entityId, makeEvent, ROOT } from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { service } from "../account/testing/fakes.ts";
import { circleCode } from "../circles/circleEvents.ts";
import { REPORT_STEP_VISIBILITY } from "../reports/reportEvents.ts";
import { CELL, SEED } from "../reports/testing/chapterSeed.ts";
import { lookalikesOf, queueOf } from "./intakeQueue.ts";
import { IncompleteCall } from "./intakeService.ts";

const FORM: ReportForm = {
  subject: "other",
  craft: "shopping",
  description: "A weekly shop for an invented neighbour",
  place: "4 Invented Lane, Larkmere",
  cell: CELL,
  when: "now",
  contact: "Knock at the green door",
};

/** A device whose named persona joined the seeded Chapter; a Warden when asked. */
async function member(isWarden: boolean) {
  const device = service();
  await device.accounts.create(generateRootSecret());
  device.events.push(...SEED);
  await device.circles.join(circleCode("chapter", ROOT.publicKey), "named");
  const account = await device.accounts.load();
  if (account === null) throw new Error("the device holds no account");
  const grantee = account.named.key;
  const grant = (role: string) =>
    makeEvent({
      type: EVENT.roleGranted,
      by: ROOT,
      entity: entityId(`intake-${role}`),
      lamport: 5,
      fields: { grantee, role },
    });
  if (isWarden) device.events.push(grant("gallant"), grant("warden"));
  const held = async () => (await device.circles.view(CIRCLE)).reports;
  const one = async (entity: string) => {
    const found = (await held()).find((r) => r.entity === entity);
    if (found === undefined) throw new Error("the Report is not on the device");
    return found;
  };
  return { ...device, me: grantee, held, one };
}

test("a Warden reviews, assesses and qualifies; a Call opens with the assessed need", async () => {
  const device = await member(true);
  const report = await device.reports.submit(CIRCLE, FORM);
  await device.intake.startReview(CIRCLE, report);
  await device.intake.assess(CIRCLE, report, {
    place: "6 Invented Lane, Larkmere",
    urgency: "high",
    sensitive: "yes",
    gallants: "2",
    note: "Called back: the lift is out of order",
  });
  const call = await device.intake.qualify(CIRCLE, report);

  expect(await device.one(report)).toMatchObject({ status: "qualified", call });
  const view = await device.circles.view(CIRCLE);
  expect(view.calls).toEqual([
    expect.objectContaining({ entity: call, report, creator: device.me }),
  ]);
  expect(view.calls[0]?.fields).toEqual({
    crafts: "shopping",
    gallants: "2",
    urgency: "high",
    sensitive: "yes",
    description: FORM.description,
    place: "6 Invented Lane, Larkmere",
    cell: CELL,
    when: "now",
    contact: FORM.contact,
  });
  const mine = device.events.filter((e) => e.header.author === device.me);
  expect(mine.every((e) => verifyEvent(e).status === "valid")).toBe(true);
  const visibilityOf = (type: string) =>
    mine.find((e) => e.header.type === type)?.header.visibility;
  expect(visibilityOf(EVENT.reportReviewStarted)).toBe(REPORT_STEP_VISIBILITY);
  // Marshals read the qualification, to know which Call stands (ADR-024).
  expect(visibilityOf(EVENT.reportQualified)).toBe(
    `${REPORT_STEP_VISIBILITY}+role:marshal`,
  );
  expect(visibilityOf(EVENT.reportAssessed)).toBe("role:warden");
  expect(visibilityOf(EVENT.callOpened)).toBe("role:warden+role:marshal");
  // The log names the acting Warden at every step (REQ-078).
  const { steps } = await device.one(report);
  expect(steps.map((s) => s.type)).toEqual([
    EVENT.reportSubmitted,
    EVENT.reportReviewStarted,
    EVENT.reportAssessed,
    EVENT.reportQualified,
  ]);
  expect(steps.every((s) => s.author === device.me)).toBe(true);
  expect(device.syncs).toEqual([]);
});

test("a Report that lacks what a Call needs is not qualified", async () => {
  const device = await member(true);
  const report = await device.reports.submit(CIRCLE, FORM);
  await device.intake.startReview(CIRCLE, report);
  await device.intake.assess(CIRCLE, report, { contact: " " });
  const before = device.events.length;
  await expect(device.intake.qualify(CIRCLE, report)).rejects.toThrow(
    IncompleteCall,
  );
  expect(device.events).toHaveLength(before);
  expect((await device.one(report)).status).toBe("in_review");
});

test("ask, merge, refer and reject each end where the lifecycle says", async () => {
  const device = await member(true);
  const { intake } = device;
  const submit = () => device.reports.submit(CIRCLE, FORM);
  const [asked, merged, referred, rejected] = [
    await submit(),
    await submit(),
    await submit(),
    await submit(),
  ];
  for (const report of [asked, merged, referred, rejected]) {
    await intake.startReview(CIRCLE, report);
  }
  await intake.ask(CIRCLE, asked, "Which entrance?");
  await intake.merge(CIRCLE, merged, asked);
  await intake.refer(CIRCLE, referred, "The district nurse");
  await intake.reject(CIRCLE, rejected, "Outside what Gallants can do");
  const states = Object.fromEntries(
    (await device.held()).map((r) => [r.entity, r]),
  );
  expect(states[asked]?.status).toBe("needs_info");
  expect(states[merged]).toMatchObject({ status: "merged", into: asked });
  expect(states[referred]?.steps.at(-1)?.text).toBe("The district nurse");
  expect(states[rejected]?.status).toBe("rejected");
});

test("a member without the Warden's role cannot take a step", async () => {
  const device = await member(false);
  const report = await device.reports.submit(CIRCLE, FORM);
  await expect(device.intake.startReview(CIRCLE, report)).rejects.toThrow(
    /no role of yours here allows qualify_reports/,
  );
  expect((await device.one(report)).status).toBe("submitted");
});

test("the queue: waiting first by urgency then age; lookalikes flagged both ways", async () => {
  const device = await member(true);
  const { intake } = device;
  const first = await device.reports.submit(CIRCLE, FORM);
  const other = await device.reports.submit(CIRCLE, {
    ...FORM,
    craft: "driving",
    cell: "gcwf7",
    contact: "An invented caretaker",
    description: "A lift to the clinic on Tuesday",
  });
  const urgent = await device.reports.submit(CIRCLE, FORM);
  const done = await device.reports.submit(CIRCLE, FORM);
  for (const report of [urgent, done]) await intake.startReview(CIRCLE, report);
  await intake.assess(CIRCLE, urgent, { urgency: "high" });
  await intake.reject(CIRCLE, done, "Invented reason");

  const reports = await device.held();
  const queue = queueOf(reports).map((r) => r.entity);
  expect(queue[0]).toBe(urgent);
  expect(queue.at(-1)).toBe(done);
  expect(new Set(queue.slice(1, 3))).toEqual(new Set([first, other]));
  const flags = lookalikesOf(reports);
  expect(flags.get(first)?.map((l) => l.entity)).toEqual([urgent]);
  expect(flags.get(urgent)?.map((l) => l.entity)).toEqual([first]);
  expect(flags.has(other)).toBe(false);
  expect(flags.has(done)).toBe(false);
});
