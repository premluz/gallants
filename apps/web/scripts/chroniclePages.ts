// The Chronicle as the evidence run uses it in a browser (TEST-017): the words it
// writes, and the ways to open the feed, post, edit and react.
import type { Locator, Page } from "playwright";
import { NEWS } from "./chronicleHarness.ts";
import { button } from "./dispatchPages.ts";
import { syncOnce } from "./memberReportFlows.ts";
import { CHAPTER } from "./reportHarness.ts";

export const POST_A = "Invented post with a photo, kept for the Chapter";
export const POST_A_EDITED =
  "Invented post with a photo, kept and then corrected";
export const POST_B = "Invented post to be deleted by its author";
export const COMPOSER = "Write to the Chronicle";
export const TOMBSTONE = "Deleted by its author.";
const SYNC_TRIES = 6;
const OUTCOME_MS = 3_000;

export const tab = (page: Page, name: string) =>
  page.getByRole("tab", { name, exact: true });
export const shown = (page: Page, text: string) =>
  page.getByText(text, { exact: true });

/** The post card around some words: the nearest ancestor holding a reaction row. */
export const postOf = (page: Page, text: string): Locator =>
  shown(page, text).locator(
    "xpath=ancestor::*[.//button[starts-with(normalize-space(), 'Thanks')]][1]",
  );

/** Syncs from the Circles tab, then opens the Chronicle, until `outcome` shows. */
export async function chronicleWith(page: Page, outcome: Locator) {
  for (let tries = 1; tries <= SYNC_TRIES; tries += 1) {
    await tab(page, "Circles").click();
    await syncOnce(page);
    await tab(page, "Chronicle").click();
    try {
      await outcome.waitFor({ timeout: OUTCOME_MS });
      return;
    } catch (error) {
      if (!(error instanceof Error && error.name === "TimeoutError"))
        throw error;
    }
  }
  throw new Error(
    `the Chronicle never showed ${outcome} in ${SYNC_TRIES} syncs`,
  );
}

/** The headings and words of the feed, in the order the page shows them. */
export async function feedOrder(page: Page): Promise<string[]> {
  const text = (await page.locator("body").textContent()) ?? "";
  const found = Object.values(NEWS)
    .map((body) => ({ body, at: text.indexOf(body) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at);
  return found.map(({ body }) => body);
}

export async function chooseChapter(page: Page) {
  await page.getByRole("combobox", { name: "Where" }).click();
  await page.getByRole("option", { name: CHAPTER.name, exact: true }).click();
}

export async function write(page: Page, body: string, photo?: Buffer) {
  await chooseChapter(page);
  await page.getByRole("textbox", { name: "What to say" }).fill(body);
  if (photo !== undefined) {
    await page.locator('input[type="file"]').setInputFiles({
      name: "invented-view.jpg",
      mimeType: "image/jpeg",
      buffer: photo,
    });
  }
  await button(page, "Keep and send").click();
  await shown(page, body).waitFor();
}

export async function edit(page: Page) {
  await button(postOf(page, POST_A), "Edit").click();
  await page
    .getByRole("textbox", { name: "Edit", exact: true })
    .fill(POST_A_EDITED);
  await button(page, "Save").click();
  await button(page, "Save").waitFor({ state: "hidden" });
  await shown(page, POST_A_EDITED).waitFor();
}

export async function thank(page: Page) {
  await button(postOf(page, NEWS.order), "Thanks").click();
  await button(postOf(page, NEWS.order), "Thanks 1").waitFor();
}

export async function chronicleSync(page: Page) {
  await tab(page, "Circles").click();
  await syncOnce(page);
  await tab(page, "Chronicle").click();
}
