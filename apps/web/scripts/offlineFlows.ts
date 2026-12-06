// What a member does with the network off, for the EXP-001 evidence run. Every state
// reached is scanned like the other screens.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "playwright";

const ALIAS = "Wren of Larkmere";
const PHRASE_WORDS = 24;
const PHRASE_WORD = /^\d+\. [a-z]+$/;
const CHOICES = [
  ["Your first craft", "Carpentry"],
  ["How well you know it", "Capable"],
  ["Your area", "Millbrook"],
] as const;

async function violations(page: Page, tags: string[]): Promise<string[]> {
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
async function openCoatOfArms(page: Page) {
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
  const phraseWords = await page.getByText(PHRASE_WORD).count();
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
  };
}
