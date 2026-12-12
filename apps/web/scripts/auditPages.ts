// The Steward's audit log in a browser (TEST-021): the log syncs from the Keep and
// names each action of the run, the export holds the Charter as changed, and the
// overview shows small counts as "fewer than 5".
import type { Page } from "playwright";
import { tab } from "./adminPages.ts";
import { button } from "./dispatchPages.ts";
import { scanOpenPage } from "./screenScans.ts";

export const RULES = "Invented rules: be kind, be on time, ask before you lend";
/** The log's names for what the run did in the Chapter (auditCopy.ts). */
export const LOGGED = [
  "Charter changed",
  "Asked to join",
  "Removed from the Circle",
  "Flag raised",
  "Sanction imposed",
  "Sanction appealed",
  "Appeal reviewed",
] as const;
const SYNC_TRIES = 5;
const OUTCOME_MS = 3_000;
const EXPORT_FILE = "circle-export.ndjson";

/** Log rows whose event name, which leads the row's text, is `name`. */
const rowsNamed = (page: Page, name: string) =>
  page.getByRole("listitem").filter({ hasText: new RegExp(`^${name}`) });

async function syncedLog(page: Page) {
  await tab(page, "Audit log").click();
  const last = rowsNamed(page, "Appeal reviewed").first();
  for (let tries = 1; tries <= SYNC_TRIES; tries += 1) {
    await button(page, "Sync the log").click();
    try {
      await last.waitFor({ timeout: OUTCOME_MS });
      return;
    } catch (error) {
      if (!(error instanceof Error && error.name === "TimeoutError"))
        throw error;
    }
  }
  const shown = await page.getByRole("listitem").allTextContents();
  const alerts = await page.getByRole("alert").allTextContents();
  throw new Error(
    `the audit log never showed the review in ${SYNC_TRIES} syncs; alerts [${alerts.join(" | ")}], ${shown.length} rows, first [${shown.slice(0, 12).join(" | ")}]`,
  );
}

async function exported(page: Page): Promise<string[]> {
  await button(page, "Export the Circle").click();
  const link = page.getByRole("link", { name: EXPORT_FILE, exact: true });
  await link.waitFor();
  const href = (await link.getAttribute("href")) ?? "";
  const body = decodeURIComponent(href.slice(href.indexOf(",") + 1));
  return body.split("\n").filter((line) => line !== "");
}

export async function auditEvidence(page: Page) {
  await syncedLog(page);
  const logged: Record<string, number> = {};
  for (const name of LOGGED) {
    logged[name] = await rowsNamed(page, name).count();
  }
  const lines = await exported(page);
  return {
    logged,
    exportedLines: lines.length,
    exportHasRules: lines.some((line) => line.includes(RULES)),
    fewerShown: await page.getByText("fewer than 5", { exact: true }).count(),
    scans: await scanOpenPage(page, "Audit log"),
  };
}
