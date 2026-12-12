// What a member does with the network off, for the EXP-001 evidence run. Every state
// reached is scanned like the other screens.
import AxeBuilder from "@axe-core/playwright";
import type { Browser, BrowserContext, Page } from "playwright";
import { availabilityShown } from "./availabilityFlows.ts";
import { namedShown } from "./personaFlows.ts";
import { EDITED_CRAFT } from "./profileFlows.ts";

export const ALIAS = "Wren of Larkmere";
const PHRASE_WORDS = 24;
const PHRASE_WORD = /^\d+\. [a-z]+$/;
const NUMBERING = /^\d+\. /;
const CHOICES = [
  ["Your first craft", "Carpentry"],
  ["How well you know it", "Capable"],
  ["Your area", "Millbrook"],
] as const;

export async function violations(
  page: Page,
  tags: string[],
): Promise<string[]> {
  const axe = await new AxeBuilder({ page }).withTags(tags).analyze();
  return axe.violations.map((v) => v.id);
}

// TASK-027: answering a Call offline is kept across a reload, and the offered state passes
// the same WCAG scan as every other screen.
export async function offerOffline(page: Page, tags: string[]) {
  await page.getByRole("button", { name: "Answer the Call" }).first().click();
  await page.reload();
  await page.getByRole("tab", { name: "Calls for Aid", exact: true }).click();
  const offered = page.getByText("You offered to help", { exact: true });
  await offered.waitFor();
  return {
    offersAfterReload: await offered.count(),
    violations: await violations(page, tags),
  };
}

// TASK-030: registering offline, and the coat of arms is still there after a reload.
export async function openCoatOfArms(page: Page) {
  await page.getByRole("tab", { name: "Coat of arms", exact: true }).click();
}

async function fillForm(page: Page) {
  const next = page.getByRole("button", {
    name: "Continue to the recovery phrase",
    exact: true,
  });
  await next.click();
  await page.getByText("Choose an alias.", { exact: true }).waitFor();
  await page.getByRole("textbox", { name: "Alias" }).fill(ALIAS);
  for (const [label, option] of CHOICES) {
    await page.getByRole("combobox", { name: label }).click();
    await page.getByRole("option", { name: option, exact: true }).click();
  }
  await next.click();
}

export async function registerOffline(page: Page, tags: string[]) {
  await openCoatOfArms(page);
  await page.getByRole("heading", { name: "Join the Order" }).waitFor();
  await fillForm(page);
  await page
    .getByRole("heading", { name: "Write down your recovery phrase" })
    .waitFor();
  const numbered = await page.getByText(PHRASE_WORD).allInnerTexts();
  const phraseWords = numbered.length;
  const phraseViolations = await violations(page, tags);
  await page.getByRole("checkbox", { name: /written the 24 words/ }).check();
  await page
    .getByRole("button", { name: "Create my coat of arms", exact: true })
    .click();
  const alias = page.getByRole("heading", { name: ALIAS, exact: true });
  await alias.waitFor();
  const profileViolations = await violations(page, tags);
  await page.reload();
  await openCoatOfArms(page);
  await alias.waitFor();
  return {
    phraseWords,
    isPhraseComplete: phraseWords === PHRASE_WORDS,
    aliasAfterReload: await alias.count(),
    violations: [...phraseViolations, ...profileViolations],
    // For restoreOnCleanDevice; the caller keeps it out of the printed report.
    phrase: numbered.map((label) => label.replace(NUMBERING, "")).join(" "),
  };
}

// TASK-029: on a device with empty storage, a wrong phrase is refused and the right one
// brings the account back, with the network off, and it is still there after a reload.
async function restoreOnCleanDevice(
  page: Page,
  phrase: string,
  tags: string[],
) {
  await openCoatOfArms(page);
  await page
    .getByRole("button", { name: "I already have an account", exact: true })
    .click();
  const field = page.getByRole("textbox", { name: "Recovery phrase" });
  const restore = page.getByRole("button", {
    name: "Restore my account",
    exact: true,
  });
  await field.fill(phrase.split(" ").reverse().join(" "));
  await restore.click();
  // The message can be on the page twice for a moment (shown in the tab, and announced
  // to screen readers outside it), so the wait looks in the tab only and the count of
  // its text is not used. The field's own state is.
  await page
    .getByRole("tabpanel", { name: "Coat of arms", exact: true })
    .getByText(/These are not a recovery phrase/)
    .waitFor();
  const isRefused = (await field.getAttribute("aria-invalid")) === "true";
  const restoreViolations = await violations(page, tags);
  await field.fill(phrase);
  await restore.click();
  const restored = page.getByRole("heading", {
    name: "Finish your coat of arms",
    exact: true,
  });
  await restored.waitFor();
  const restoredViolations = await violations(page, tags);
  await page.reload();
  await openCoatOfArms(page);
  await restored.waitFor();
  return {
    isWrongPhraseRefused: isRefused,
    accountAfterReload: await restored.count(),
    violations: [...restoreViolations, ...restoredViolations],
  };
}

const UNREACHABLE = /Could not reach your Keep/;
const UP_TO_DATE = "Up to date with your Keep.";

/**
 * TASK-034: with the network off the screen says the Keep was not reached; with it
 * back, one sync brings the device up to date.
 */
export async function syncWhenOnline(page: Page, context: BrowserContext) {
  await page.getByText(UNREACHABLE).waitFor();
  const unreachableOffline = await page.getByText(UNREACHABLE).count();
  await context.setOffline(false);
  await page.getByRole("button", { name: "Sync now", exact: true }).click();
  const upToDate = page.getByText(UP_TO_DATE, { exact: true });
  await upToDate.waitFor();
  return { unreachableOffline, upToDateOnline: await upToDate.count() };
}

/** A second browser profile: nothing of the first device's storage exists in it. */
export async function restoreEvidence(
  browser: Browser,
  url: string,
  phrase: string,
  options: { viewport: { width: number; height: number }; tags: string[] },
) {
  const context = await browser.newContext({ viewport: options.viewport });
  try {
    const page = await context.newPage();
    await page.goto(url);
    await page.waitForFunction(
      () => navigator.serviceWorker.controller !== null,
    );
    await context.setOffline(true);
    await page.reload();
    const restored = await restoreOnCleanDevice(page, phrase, options.tags);
    // TEST-005, phrase path: once the Keep is in reach the history is back.
    const synced = await syncWhenOnline(page, context);
    const alias = page.getByRole("heading", { name: ALIAS, exact: true });
    await alias.waitFor();
    // The edit made on the first device arrives too: both events merged.
    const edited = page.getByText(EDITED_CRAFT, { exact: true });
    return {
      ...restored,
      ...synced,
      aliasAfterSync: await alias.count(),
      editedCraftAfterSync: await edited.count(),
      // TASK-036: so do the availability events, which only Marshals and the member read.
      availabilityAfterSync: await availabilityShown(page),
      // TASK-037: the named persona's own session brought its coat of arms back too.
      namedAfterSync: await namedShown(page),
    };
  } finally {
    await context.close();
  }
}
