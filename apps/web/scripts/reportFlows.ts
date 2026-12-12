// TEST-013 in a browser (TASK-045): a Visitor with no account reports through the
// public form, follows the private link, answers a Warden, withdraws; then a script
// floods the Keep. Against a local Keep whose stamp is the real default.

import type { LocalPush } from "@gallants/keep/testing";
import type { SignedEvent } from "@gallants/protocol";
import type { Browser, Page } from "playwright";
import { adminEvidence } from "./adminFlows.ts";
import { chronicleEvidence } from "./chronicleFlows.ts";
import { dispatchEvidence } from "./dispatchEvidence.ts";
import { intakeEvidence } from "./intakeFlows.ts";
import { memberReportEvidence } from "./memberReportFlows.ts";
import { noticeEvidence } from "./noticeFlows.ts";
import { violations } from "./offlineFlows.ts";
import { questEvidence } from "./questFlows.ts";
import { flood } from "./reportFlood.ts";
import {
  AREA,
  CHAPTER,
  foundReportChapter,
  stepsOnKeep,
  wardenAsks,
} from "./reportHarness.ts";
import { rosterEvidence } from "./rosterFlows.ts";
import { OUT_DIR, scanReportPages } from "./screenScans.ts";

const DESCRIPTION = "A weekly shop for an invented neighbour";
const QUESTION = "Which entrance should the helper use?";
const ANSWER = "The green door on the lane side";
const FLOOD = 12;
/** What an empty form must say, one message per required answer. */
export const MISSING_ANSWERS = [
  "Pick the kind of help.",
  "Say what is needed.",
  "Pick the area.",
  "Give the address where help is needed.",
  "Say how to reach the person.",
];

/** Where the appearance scans open their own pages. */
type Scans = { browser: Browser; url: string };
type Options = { viewport: { width: number; height: number }; tags: string[] };

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const shown = (page: Page, text: string) =>
  page.getByText(text, { exact: false }).first();

export async function choose(page: Page, label: string, option: string) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

export async function fillReport(page: Page, description: string) {
  if (AREA === undefined) throw new Error("the form lists no areas");
  await choose(page, "What kind of help", "Shopping and errands");
  await page.getByRole("textbox", { name: "What is needed" }).fill(description);
  await choose(page, "Area", AREA.label);
  await page.getByRole("textbox", { name: "Address" }).fill("4 Invented Lane");
  await page
    .getByRole("textbox", { name: "How to reach the person" })
    .fill("Knock at the green door");
}

async function submit(page: Page, tags: string[]) {
  await page
    .getByRole("link", { name: "Report someone who needs help", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "Report someone who needs help" })
    .waitFor();
  const notices = {
    emergency: await shown(
      page,
      "Gallants is not an emergency service",
    ).count(),
    sensitive: await shown(page, "Share only what a helper needs").count(),
  };
  await button(page, "Send the Report").click();
  await shown(page, "Say what is needed.").waitFor();
  const missing: Record<string, number> = {};
  for (const message of MISSING_ANSWERS) {
    missing[message] = await page.getByText(message, { exact: true }).count();
  }
  await fillReport(page, DESCRIPTION);
  await shown(page, `call ${CHAPTER.emergency} now`).waitFor();
  await shown(page, `goes to the Chapter ${CHAPTER.name}`).waitFor();
  await page.screenshot({ path: `${OUT_DIR}report-form.png`, fullPage: true });
  const formViolations = await violations(page, tags);
  await button(page, "Send the Report").click();
  await page.getByRole("heading", { name: "Your Report was sent" }).waitFor();
  const link = await page
    .getByRole("textbox", { name: "Private link" })
    .inputValue();
  const sentViolations = await violations(page, tags);
  return {
    notices,
    missing,
    link,
    violations: [...formViolations, ...sentViolations],
  };
}

async function follow(
  page: Page,
  at: { keep: string; link: string; warden: SignedEvent; scans: Scans },
  tags: string[],
) {
  const { keep, link, warden } = at;
  await page.goto(link);
  await shown(page, "Sent. Waiting for a Warden.").waitFor();
  const entity = await wardenAsks(keep, warden, DESCRIPTION, QUESTION);
  await button(page, "Check again").click();
  await shown(page, "A Warden has a question for you.").waitFor();
  const isQuestionShown = (await shown(page, QUESTION).count()) === 1;
  await page.getByRole("textbox", { name: "Add information" }).fill(ANSWER);
  await button(page, "Send").click();
  await shown(page, "A Warden is reading it.").waitFor();
  await page.screenshot({
    path: `${OUT_DIR}report-status.png`,
    fullPage: true,
  });
  const statusViolations = await violations(page, tags);
  // While the Report is open, so the scans see the page with all its controls.
  const settled = "A Warden is reading it.";
  const { browser, url } = at.scans;
  const appearances = await scanReportPages(browser, url, { link, settled });
  await button(page, "Withdraw the Report").click();
  await shown(page, "Withdrawn by you.").waitFor();
  return {
    isQuestionShown,
    appearances,
    canStillAct: (await button(page, "Withdraw the Report").count()) > 0,
    stepsOnKeep: await stepsOnKeep(keep, entity),
    violations: statusViolations,
  };
}

export async function reportEvidence(
  browser: Browser,
  url: string,
  keep: string,
  options: Options,
  push: LocalPush,
) {
  const { warden, invite, wardenInvite } = await foundReportChapter(keep);
  const context = await browser.newContext({ viewport: options.viewport });
  const page = await context.newPage();
  const requested: string[] = [];
  page.on("request", (request) => requested.push(request.url()));
  await page.goto(url);
  const sent = await submit(page, options.tags);
  const code = sent.link.split("/").at(-1) ?? "";
  const followed = await follow(
    page,
    { keep, link: sent.link, warden, scans: { browser, url } },
    options.tags,
  );
  await context.close();
  const at = { url, keep, invite };
  const member = await memberReportEvidence(browser, at, options);
  const wardenAt = { url, keep, invite: wardenInvite, warden };
  const intake = await intakeEvidence(browser, wardenAt, options);
  const roster = await rosterEvidence(browser, at, options);
  const dispatch = await dispatchEvidence(browser, wardenAt, options);
  const chronicle = await chronicleEvidence(browser, wardenAt, options);
  const quests = await questEvidence(browser, wardenAt, options);
  const admin = await adminEvidence(browser, wardenAt, options);
  const notices = await noticeEvidence(wardenAt, options, push);
  const outcomes = await flood(keep, FLOOD);
  return {
    notices: sent.notices,
    missingAnswersNamed: sent.missing,
    isCodeInFragment: new URL(sent.link).hash.endsWith(code) && code.length > 0,
    requestsCarryingTheCode: requested.filter((sentUrl) =>
      sentUrl.includes(code),
    ).length,
    ...followed,
    member,
    intake,
    roster,
    dispatch,
    chronicle,
    quests,
    admin,
    noticeRun: notices,
    flood: {
      sent: FLOOD,
      accepted: outcomes.filter((outcome) => outcome === "accepted").length,
      rateLimited: outcomes.filter((outcome) => outcome === "rate_limited")
        .length,
    },
    violations: [...sent.violations, ...followed.violations],
  };
}
