// The Keep console in a browser (TEST-021; ADR-028, decision 13): a Seneschal reads
// the Keep's status, approves a founding from its code and adds a skill entry, each
// kept on the device and waiting until the next sync.
import type { Page } from "playwright";
import { screenWith, tab, textbox } from "./adminPages.ts";
import { button } from "./dispatchPages.ts";
import { syncOnce } from "./memberReportFlows.ts";

export const SKILL = {
  key: "boat-handling",
  label: "Invented boat handling",
  group: "health",
} as const;
const KEEP = "Keep";
const WAITING =
  "1 change of yours waits for the Keep. It is sent on the next sync.";

const hosted = (page: Page) =>
  page
    .getByRole("list", { name: "Hosted Circles", exact: true })
    .getByRole("listitem");

/** Opens the console once the Seneschal grant has reached this device. */
export async function openConsole(page: Page) {
  await screenWith(page, KEEP, button(page, "Read the Keep's status"));
}

/** The status as the page shows it: hosted Circles' rows and the version line. */
export async function readStatus(page: Page) {
  await button(page, "Read the Keep's status").click();
  await hosted(page).first().waitFor();
  return {
    hosted: await hosted(page).allTextContents(),
    version: await page.getByText("Software version").count(),
  };
}

/** Each step waits on this device first, then the sync sends it. */
async function keptThenSent(page: Page): Promise<number> {
  const waiting = page.getByText(WAITING, { exact: true });
  await waiting.waitFor();
  const shown = await waiting.count();
  await tab(page, "Circles").click();
  await syncOnce(page);
  await tab(page, KEEP).click();
  await button(page, "Read the Keep's status").waitFor();
  return shown;
}

export async function approve(page: Page, code: string): Promise<number> {
  await textbox(page, "Recognition code").fill(code);
  await button(page, "Approve the founding").click();
  return keptThenSent(page);
}

export async function addSkill(page: Page): Promise<number> {
  await textbox(page, "Key").fill(SKILL.key);
  await textbox(page, "Label").fill(SKILL.label);
  await textbox(page, "Group key").fill(SKILL.group);
  await page
    .getByRole("switch", { name: "Needs a credential", exact: true })
    .click();
  await button(page, "Save the entry").click();
  return keptThenSent(page);
}
