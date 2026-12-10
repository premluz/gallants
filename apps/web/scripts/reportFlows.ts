// TEST-013 in a browser (TASK-045): a Visitor with no account reports through the
// public form, follows the private link, answers a Warden, withdraws; then a script
// floods the Keep. Against a local Keep whose stamp is the real default.
import type { SignedEvent } from "@gallants/protocol";
import type { Browser, Page } from "playwright";
import { violations } from "./offlineFlows.ts";
import {
  AREA,
  CHAPTER,
  flood,
  foundReportChapter,
  stepsOnKeep,
  wardenAsks,
} from "./reportHarness.ts";
import { OUT_DIR } from "./screenScans.ts";

const DESCRIPTION = "A weekly shop for an invented neighbour";
const QUESTION = "Which entrance should the helper use?";
const ANSWER = "The green door on the lane side";
const FLOOD = 12;
/** What an empty form must say, one message per required answer. */
const MISSING_ANSWERS = [
  "Pick the kind of help.",
  "Say what is needed.",
  "Pick the area.",
  "Give the address where help is needed.",
  "Say how to reach the person.",
];

type Options = { viewport: { width: number; height: number }; tags: string[] };

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const shown = (page: Page, text: string) =>
  page.getByText(text, { exact: false }).first();

async function choose(page: Page, label: string, option: string) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

async function fill(page: Page) {
  if (AREA === undefined) throw new Error("the form lists no areas");
  await choose(page, "What kind of help", "Shopping and errands");
  await page.getByRole("textbox", { name: "What is needed" }).fill(DESCRIPTION);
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
  await fill(page);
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
  at: { keep: string; link: string; warden: SignedEvent },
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
  await button(page, "Withdraw the Report").click();
  await shown(page, "Withdrawn by you.").waitFor();
  return {
    isQuestionShown,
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
) {
  const warden = await foundReportChapter(keep);
  const context = await browser.newContext({ viewport: options.viewport });
  const page = await context.newPage();
  const requested: string[] = [];
  page.on("request", (request) => requested.push(request.url()));
  await page.goto(url);
  const sent = await submit(page, options.tags);
  const code = sent.link.split("/").at(-1) ?? "";
  const followed = await follow(
    page,
    { keep, link: sent.link, warden },
    options.tags,
  );
  await context.close();
  const outcomes = await flood(keep, FLOOD);
  return {
    notices: sent.notices,
    missingAnswersNamed: sent.missing,
    isCodeInFragment: new URL(sent.link).hash.endsWith(code) && code.length > 0,
    requestsCarryingTheCode: requested.filter((sentUrl) =>
      sentUrl.includes(code),
    ).length,
    ...followed,
    flood: {
      sent: FLOOD,
      accepted: outcomes.filter((outcome) => outcome === "accepted").length,
      rateLimited: outcomes.filter((outcome) => outcome === "rate_limited")
        .length,
    },
    violations: [...sent.violations, ...followed.violations],
  };
}

type ReportEvidence = Awaited<ReturnType<typeof reportEvidence>>;

/** What TEST-013 expects and the run did not show; empty when it passed. */
export function reportProblems(report: ReportEvidence): string[] {
  const { flood: flooded } = report;
  const checks: [boolean, string][] = [
    [report.notices.emergency === 1, "no emergency notice"],
    [report.notices.sensitive === 1, "no sensitive-detail warning"],
    [
      MISSING_ANSWERS.every(
        (message) => report.missingAnswersNamed[message] === 1,
      ),
      "a missing answer was not named exactly once",
    ],
    [report.isCodeInFragment, "the code is not in the fragment"],
    [report.requestsCarryingTheCode === 0, "a request carried the code"],
    [report.isQuestionShown, "the Warden's question was not shown"],
    [!report.canStillAct, "a withdrawn Report can still be acted on"],
    [
      report.stepsOnKeep.at(-1) === "report.withdrawn",
      "the Keep holds no withdrawal",
    ],
    [
      report.stepsOnKeep.includes("report.info_added"),
      "the Keep holds no answer",
    ],
    [flooded.accepted < flooded.sent, "the flood was not throttled"],
    [
      flooded.accepted + flooded.rateLimited === flooded.sent,
      "a flooded Report was refused for another reason",
    ],
    [flooded.rateLimited > 0, "no Report was rate limited"],
    [report.violations.length === 0, "WCAG violations"],
  ];
  return checks.filter(([holds]) => !holds).map(([, problem]) => problem);
}
