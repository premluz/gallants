// The administration screens as the TEST-021 run uses them in a browser: a tab that
// shows something only after a sync, the Steward's Circle page, and the moderation
// steps from a flag to a reviewed appeal.
import type { Hex } from "@gallants/protocol";
import type { Locator, Page } from "playwright";
import { button } from "./dispatchPages.ts";
import { syncOnce } from "./memberReportFlows.ts";
import { choose } from "./reportFlows.ts";
import { openChapter } from "./rosterFlows.ts";

const SYNC_TRIES = 6;
const OUTCOME_MS = 3_000;
// As CircleMembers shows a key: its first characters, then an ellipsis.
const SHOWN_KEY_CHARS = 8;

export const tab = (page: Page, name: string) =>
  page.getByRole("tab", { name, exact: true });
export const textbox = (scope: Page | Locator, name: string) =>
  scope.getByRole("textbox", { name, exact: true });

/** Syncs from the Circles tab, then opens `screen`, until `outcome` shows. */
export async function screenWith(page: Page, screen: string, outcome: Locator) {
  for (let tries = 1; tries <= SYNC_TRIES; tries += 1) {
    await tab(page, "Circles").click();
    await syncOnce(page);
    await tab(page, screen).click();
    try {
      await outcome.waitFor({ timeout: OUTCOME_MS });
      return;
    } catch (error) {
      if (!(error instanceof Error && error.name === "TimeoutError"))
        throw error;
    }
  }
  throw new Error(`${screen} never showed ${outcome} in ${SYNC_TRIES} syncs`);
}

/** Syncs, then opens the Chapter's page, until `outcome` shows on it. */
export async function chapterWith(page: Page, outcome: (p: Page) => Locator) {
  for (let tries = 1; tries <= SYNC_TRIES; tries += 1) {
    await tab(page, "Circles").click();
    await syncOnce(page);
    await openChapter(page);
    try {
      await outcome(page).waitFor({ timeout: OUTCOME_MS });
      return;
    } catch (error) {
      if (!(error instanceof Error && error.name === "TimeoutError"))
        throw error;
    }
  }
  throw new Error(`the Chapter's page never showed ${outcome(page)}`);
}

export const memberRow = (page: Page, key: Hex) =>
  page
    .getByRole("list", { name: "Members", exact: true })
    .getByRole("listitem")
    .filter({ hasText: `${key.slice(0, SHOWN_KEY_CHARS)}…` });

export async function editSettings(page: Page, rules: string) {
  await chapterWith(page, (p) =>
    p.getByRole("heading", { name: "Settings", exact: true }),
  );
  await textbox(page, "Rules").fill(rules);
  await choose(page, "Squires may post in the Chronicle", "Yes");
  await button(page, "Save settings").click();
  await tab(page, "Circles").click();
  await syncOnce(page);
}

/** A code that admits `uses` people, read from the Steward's Circle page. */
export async function bulkInvite(page: Page, uses: number): Promise<string> {
  await chapterWith(page, (p) => button(p, "Create an invite code"));
  await page
    .getByRole("spinbutton", { name: "People it admits", exact: true })
    .fill(String(uses));
  await button(page, "Create an invite code").click();
  const code = textbox(page, "Invite code");
  await code.waitFor();
  return code.inputValue();
}

export async function removeMember(page: Page, key: Hex) {
  const remove = (p: Page) =>
    button(memberRow(p, key), "Remove from the Circle");
  await chapterWith(page, remove);
  await remove(page).click();
  await tab(page, "Circles").click();
  await syncOnce(page);
}
