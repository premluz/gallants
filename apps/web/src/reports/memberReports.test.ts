// A member's Report as their device writes it, before any sync (REQ-046, REQ-075).
import {
  EVENT,
  generateRootSecret,
  type ReportForm,
  verifyEvent,
} from "@gallants/protocol";
import {
  BRAN,
  CIRCLE,
  entityId,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { NOW, service } from "../account/testing/fakes.ts";
import { circleCode } from "../circles/circleEvents.ts";
import { NotYourReport } from "./memberReports.ts";
import { REPORT_STEP_VISIBILITY } from "./reportEvents.ts";
import { CELL, SEED, warden } from "./testing/chapterSeed.ts";

const FORM: ReportForm = {
  subject: "self",
  craft: "shopping",
  description: "A weekly shop for an invented member",
  place: "4 Invented Lane, Larkmere",
  cell: CELL,
  when: "now",
  contact: "Knock at the green door",
};

/** A device whose named persona joined the seeded Chapter, which anyone may join. */
async function member() {
  const device = service();
  await device.accounts.create(generateRootSecret());
  device.events.push(...SEED);
  await device.circles.join(circleCode("chapter", ROOT.publicKey), "named");
  const [entry] = await device.circles.list();
  if (entry?.status !== "member") throw new Error("the join did not take");
  return device;
}

test("a member's Report is signed by the persona that joined and kept on the device", async () => {
  const device = await member();
  const { named, masked } = await device.accounts.load().then((loaded) => {
    if (loaded === null) throw new Error("the device holds no account");
    return loaded;
  });

  const entity = await device.reports.submit(CIRCLE, FORM);

  const kept = device.events.filter(
    (event) => event.header.type === EVENT.reportSubmitted,
  );
  expect(kept).toHaveLength(1);
  const [event] = kept;
  if (event === undefined) throw new Error("no Report was kept");
  expect(verifyEvent(event).status).toBe("valid");
  expect(event.header.author).toBe(named.key);
  expect(event.header.author).not.toBe(masked.key);
  expect(event.header.visibility).toBe(REPORT_STEP_VISIBILITY);
  expect(event.payload?.fields).toEqual(FORM);
  const [shown, ...others] = (await device.circles.view(CIRCLE)).reports;
  expect(others).toEqual([]);
  expect(shown).toMatchObject({
    entity,
    status: "submitted",
    creator: named.key,
    fields: FORM,
    written: NOW,
  });
  // Written with no Keep in reach: nothing asked for a sync.
  expect(device.syncs).toEqual([]);
});

test("two Reports from one member are two entities", async () => {
  const device = await member();
  const first = await device.reports.submit(CIRCLE, FORM);
  const second = await device.reports.submit(CIRCLE, FORM);
  expect(second).not.toBe(first);
  expect((await device.circles.view(CIRCLE)).reports).toHaveLength(2);
});

test("a device that joined no Circle there cannot report as a member", async () => {
  const device = service();
  await device.accounts.create(generateRootSecret());
  await expect(device.reports.submit(CIRCLE, FORM)).rejects.toThrow(
    /no persona of this device joined/,
  );
  expect(
    device.events.some((e) => e.header.type === EVENT.reportSubmitted),
  ).toBe(false);
});

test("a member answers a Warden's question and withdraws; another member's Report is not theirs", async () => {
  const device = await member();
  const report = await device.reports.submit(CIRCLE, FORM);
  const question = (type: string, lamport: number, fields = {}) =>
    makeEvent({
      type,
      by: BRAN,
      entity: report,
      lamport,
      auth: warden,
      fields,
    });
  device.events.push(
    question(EVENT.reportReviewStarted, 10),
    question(EVENT.reportInfoRequested, 11, { question: "Which door?" }),
  );
  const shown = async () =>
    (await device.circles.view(CIRCLE)).reports.find(
      (r) => r.entity === report,
    );
  expect((await shown())?.status).toBe("needs_info");
  expect((await shown())?.steps.at(-1)?.text).toBe("Which door?");

  await device.reports.addInformation(CIRCLE, report, "The green one");
  expect((await shown())?.status).toBe("in_review");
  await device.reports.withdraw(CIRCLE, report);
  expect((await shown())?.status).toBe("withdrawn");
  const mine = device.events
    .filter((e) => e.header.entity === report)
    .slice(-2);
  expect(mine.map((e) => e.header.type)).toEqual([
    EVENT.reportInfoAdded,
    EVENT.reportWithdrawn,
  ]);
  expect(mine.every((e) => verifyEvent(e).status === "valid")).toBe(true);
  expect(
    mine.every((e) => e.header.visibility === REPORT_STEP_VISIBILITY),
  ).toBe(true);
  expect(device.syncs).toEqual([]);

  const before = device.events.length;
  const theirs = entityId("someone-elses-report");
  await expect(device.reports.withdraw(CIRCLE, theirs)).rejects.toThrow(
    NotYourReport,
  );
  await expect(
    device.reports.addInformation(CIRCLE, theirs, "Not mine to add"),
  ).rejects.toThrow(NotYourReport);
  expect(device.events).toHaveLength(before);
});
