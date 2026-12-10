// TEST-014 in a browser (TASK-048): a member made a Warden works the Chapter's Reports
// with the network off (a duplicate flagged and merged, a correction and an assessment,
// a qualification that opens a Call), the steps reach the Keep on the next sync, and a
// Visitor's private link follows a Report passed to another Chapter.
import { EVENT, type Hex, type SignedEvent } from "@gallants/protocol";
import type { Browser, Page } from "playwright";
import { statusLinkOf } from "../src/reports/statusLink.ts";
import { device, syncUntil } from "./circleFlows.ts";
import {
  copySteps,
  deliver,
  eventsAbout,
  grantWithStatus,
  joinedKeys,
  passOn,
  reportOnKeep,
  visitorReports,
  waitingOnKeep,
} from "./intakeHarness.ts";
import { join, syncOnce } from "./memberReportFlows.ts";
import { choose } from "./reportFlows.ts";
import { scanOpenPage } from "./screenScans.ts";

const SHARED_CONTACT = "Invented contact by the mill";
const FIRST = "A lift to the market for an invented neighbour";
const REPEAT = "The invented neighbour by the mill needs a ride";
const PASSED = "A garden gate to mend for an invented neighbour";
const CORRECTED = "A lift to the market on Friday for an invented neighbour";
const NOTE = "Invented call back at noon";
const CONSOLE = /^Intake console \(\d+ waiting\)$/;
const CALL_OPEN = "Open. A Marshal dispatches it.";

type Options = { viewport: { width: number; height: number }; tags: string[] };
type At = { url: string; keep: string; invite: string; warden: SignedEvent };

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const line = (page: Page, description: string) =>
  page.getByRole("listitem").filter({ hasText: description });
const said = (page: Page, text: string) =>
  page.getByText(text, { exact: true });

async function open(page: Page, description: string) {
  await line(page, description).click();
  await page.getByRole("heading", { name: description, exact: true }).waitFor();
}

/** A new member of the Chapter whom the founding key then makes a Warden. */
async function becomeWarden(page: Page, at: At): Promise<Hex> {
  const before = new Set(await joinedKeys(at.keep));
  await join(page, at.invite);
  await syncOnce(page);
  const joined = (await joinedKeys(at.keep)).filter((key) => !before.has(key));
  const [me] = joined;
  if (me === undefined || joined.length > 1) {
    throw new Error(`expected one new member, the Keep holds ${joined.length}`);
  }
  await grantWithStatus(at.keep, me, "warden");
  return me;
}

/** The queue with its flags, then the first Report under review, in four appearances. */
async function reviewFirst(page: Page) {
  await page.getByRole("heading", { name: "Intake console" }).waitFor();
  const flagged = {
    first: await line(page, FIRST)
      .filter({ hasText: "Possible duplicate" })
      .count(),
    repeat: await line(page, REPEAT)
      .filter({ hasText: "Possible duplicate" })
      .count(),
  };
  const scans = await scanOpenPage(page, "Intake console");
  await open(page, FIRST);
  const namesContact = await page.getByText("same contact").count();
  await button(page, "Start review").click();
  await page.getByRole("heading", { name: "Correct and assess" }).waitFor();
  scans.push(...(await scanOpenPage(page, "Intake report")));
  return { flagged, namesContact, scans };
}

async function assessMergeQualify(page: Page) {
  await page.getByRole("textbox", { name: "What is needed" }).fill(CORRECTED);
  await choose(page, "Urgency", "Urgent");
  await page.getByRole("textbox", { name: "Note for Wardens" }).fill(NOTE);
  await button(page, "Save the assessment").click();
  await page.getByRole("heading", { name: CORRECTED, exact: true }).waitFor();
  await button(page, "All Reports").click();
  const isUrgentFirst =
    (await page.getByRole("listitem").first().textContent())?.includes(
      CORRECTED,
    ) ?? false;
  await open(page, REPEAT);
  await button(page, "Start review").click();
  await choose(page, "Merge into", CORRECTED);
  await button(page, "Merge").click();
  await said(page, "Merged").waitFor();
  await button(page, "All Reports").click();
  await open(page, CORRECTED);
  await button(page, "Qualify and open a Call for Aid").click();
  await said(page, CALL_OPEN).waitFor();
  await button(page, "All Reports").click();
  await button(page, "Back to the Chapter").click();
  return { isUrgentFirst };
}

/** What the Keep holds of the Warden's offline work. */
async function onKeep(keep: string, first: Hex, repeat: Hex, me: Hex) {
  const about = await eventsAbout(keep, first);
  const types = about.map((event) => event.header.type);
  const call = about.find((event) => event.header.type === EVENT.callOpened);
  const merge = (await eventsAbout(keep, repeat)).find(
    (event) => event.header.type === EVENT.reportMerged,
  );
  const assessed = about.find(
    (event) => event.header.type === EVENT.reportAssessed,
  );
  return {
    types,
    isCallOfReportByWarden:
      call?.payload?.report === first && call.header.author === me,
    isMergedIntoFirst: merge?.payload?.into === first,
    assessedBy: assessed?.header.author === me,
  };
}

/** The Visitor's link before, during and after the Report is passed on. */
async function followPassedOn(browser: Browser, at: At, code: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(statusLinkOf(at.url, code));
  const state = (text: string) =>
    page.getByText(text, { exact: false }).first().waitFor();
  await state("Sent. Waiting for a Warden.");
  const copy = await passOn(at.keep, at.warden, code);
  await button(page, "Check again").click();
  await state("Passed to another Chapter.");
  await deliver(at.keep, copy);
  await button(page, "Check again").click();
  await state("Sent. Waiting for a Warden.");
  await button(page, "Withdraw the Report").click();
  await state("Withdrawn by you.");
  const stepsThere = await copySteps(at.keep, code, copy);
  await context.close();
  return stepsThere;
}

/** Two Reports that share a contact, and one to pass on; returns that one's code. */
async function visitorsReport(keep: string): Promise<string> {
  await visitorReports(keep, {
    description: FIRST,
    contact: SHARED_CONTACT,
  });
  await visitorReports(keep, {
    description: REPEAT,
    contact: SHARED_CONTACT,
  });
  return visitorReports(keep, {
    description: PASSED,
    contact: "Invented contact by the bridge",
  });
}

export async function intakeEvidence(
  browser: Browser,
  at: At,
  options: Options,
) {
  const { context, page } = await device(browser, at.url, options);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const beforeGrant = await waitingOnKeep(at.keep);
  const me = await becomeWarden(page, at);
  const passed = await visitorsReport(at.keep);
  const first = (await reportOnKeep(at.keep, FIRST)).header.entity;
  const repeat = (await reportOnKeep(at.keep, REPEAT)).header.entity;
  const console = page.getByRole("button", { name: CONSOLE });
  await syncUntil(page, console);
  // The console's own count against the Keep's, which holds Reports written before
  // this member was made a Warden (ADR-023, decision 16).
  const waiting = {
    shown: Number(/\d+/.exec((await console.textContent()) ?? "")?.[0]),
    onKeep: await waitingOnKeep(at.keep),
    beforeGrant,
  };
  await context.setOffline(true);
  await console.click();
  const review = await reviewFirst(page);
  const worked = await assessMergeQualify(page);
  const whileOffline = (await eventsAbout(at.keep, first)).length;
  await context.setOffline(false);
  await syncOnce(page);
  const kept = await onKeep(at.keep, first, repeat, me);
  await context.close();
  const passedOn = await followPassedOn(browser, at, passed);
  return { waiting, ...review, ...worked, whileOffline, kept, passedOn };
}

export type IntakeEvidence = Awaited<ReturnType<typeof intakeEvidence>>;
