// TEST-007's Report step in a browser (TASK-045): a member of a Chapter writes a Report
// with the network off, it survives a reload, and after the network returns it is on
// the Keep once, however often the device syncs.
import type { Browser, Page } from "playwright";
import { device } from "./circleFlows.ts";
import { violations } from "./offlineFlows.ts";
import { fillReport } from "./reportFlows.ts";
import { CHAPTER, reportsOnKeep } from "./reportHarness.ts";
import { OUT_DIR } from "./screenScans.ts";

const DESCRIPTION = "A lift to the clinic for an invented member";
const WRITTEN =
  "Written. A Warden reads it once this device has synced with your Keep.";
const OPEN_FORM = "Report a need to this Chapter";
const UP_TO_DATE = "Up to date with your Keep.";
const SYNC_TRIES = 6;
const OUTCOME_MS = 3_000;

type Options = { viewport: { width: number; height: number }; tags: string[] };

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const written = (page: Page) => page.getByText(WRITTEN, { exact: true });

async function openChapter(page: Page) {
  await page.getByRole("tab", { name: "Circles", exact: true }).click();
  await page.getByRole("listitem").first().click();
}

/** Joins the Chapter by invite and syncs until the Keep lets the member read it. */
export async function join(page: Page, invite: string) {
  await page
    .getByRole("textbox", { name: "Invite or Circle code" })
    .fill(invite);
  await page.getByRole("radio", { name: "Visor up", exact: true }).click();
  await button(page, "Join").click();
  await page.getByRole("listitem").first().click();
  for (let tries = 1; tries <= SYNC_TRIES; tries += 1) {
    await button(page, "Sync now").click();
    try {
      await button(page, OPEN_FORM).waitFor({ timeout: OUTCOME_MS });
      return;
    } catch (error) {
      if (!(error instanceof Error && error.name === "TimeoutError"))
        throw error;
    }
  }
  throw new Error(`the Chapter was not readable after ${SYNC_TRIES} syncs`);
}

async function writeOffline(page: Page, tags: string[]) {
  await button(page, OPEN_FORM).click();
  await page
    .getByRole("heading", { name: `Report a need to ${CHAPTER.name}` })
    .waitFor();
  const emergency = await page
    .getByText(`call ${CHAPTER.emergency} now`, { exact: false })
    .count();
  await fillReport(page, DESCRIPTION);
  const formViolations = await violations(page, tags);
  await page.screenshot({
    path: `${OUT_DIR}member-report-form.png`,
    fullPage: true,
  });
  await button(page, "Save the Report").click();
  await written(page).waitFor();
  const listViolations = await violations(page, tags);
  return { emergency, violations: [...formViolations, ...listViolations] };
}

/** One sync from a page that has shown no sync outcome yet. */
export async function syncOnce(page: Page) {
  await button(page, "Sync now").click();
  await page.getByText(UP_TO_DATE, { exact: true }).waitFor();
}

export async function memberReportEvidence(
  browser: Browser,
  at: { url: string; keep: string; invite: string },
  options: Options,
) {
  const { keep } = at;
  const { context, page } = await device(browser, at.url, options);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await join(page, at.invite);
  await context.setOffline(true);
  const form = await writeOffline(page, options.tags);
  await page.reload();
  await openChapter(page);
  await written(page).waitFor();
  const keptAfterReload = await written(page).count();
  const onKeepWhileOffline = await reportsOnKeep(keep, DESCRIPTION);
  await context.setOffline(false);
  await syncOnce(page);
  const onKeepAfterSync = await reportsOnKeep(keep, DESCRIPTION);
  await page.reload();
  await page.getByRole("tab", { name: "Circles", exact: true }).click();
  await syncOnce(page);
  const onKeepAfterSecondSync = await reportsOnKeep(keep, DESCRIPTION);
  await page.getByRole("listitem").first().click();
  await written(page).waitFor();
  const shownAfterSyncs = await written(page).count();
  await context.close();
  return {
    emergencyNotice: form.emergency,
    keptAfterReload,
    onKeepWhileOffline,
    onKeepAfterSync,
    onKeepAfterSecondSync,
    shownAfterSyncs,
    violations: form.violations,
  };
}
