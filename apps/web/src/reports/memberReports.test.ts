// A member's Report as their device writes it, before any sync (REQ-046, REQ-075).
import {
  EVENT,
  generateRootSecret,
  type ReportForm,
  verifyEvent,
} from "@gallants/protocol";
import { CIRCLE, ROOT } from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { NOW, service } from "../account/testing/fakes.ts";
import { circleCode } from "../circles/circleEvents.ts";
import { REPORT_STEP_VISIBILITY } from "./reportEvents.ts";
import { CELL, SEED } from "./testing/chapterSeed.ts";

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
