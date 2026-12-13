// TASK-032, TEST-005 bundle path: the first device files a recovery bundle on the Keep;
// a second browser profile, with nothing of the first, finds it with the recovery name
// and passphrase alone and regains both personas once it syncs. Before that the member
// changes the passphrase, and the bundle under the old one is gone (ADR-018, decision 6).
import type { Browser, Page } from "playwright";
import { ALIAS, openCoatOfArms, violations } from "./offlineFlows.ts";
import { namedShown } from "./personaFlows.ts";

// Invented, like every person in the evidence; the recovery name is the alias.
const OLD_PASSPHRASE = "copper kettle north meadow";
export const PASSPHRASE = "violet anchor quiet harbour";
const STORED =
  "Stored on your Keep. Keep the recovery name and passphrase somewhere safe.";
export const NOT_FOUND = /Your Keep holds no bundle for this recovery name/;

const passphraseField = (page: Page) =>
  page.getByLabel("Passphrase", { exact: true });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

/** Online, on the first device, after its sync. */
export async function storeBundle(page: Page, tags: string[]) {
  await openCoatOfArms(page);
  await page.getByRole("heading", { name: "Recovery bundle" }).waitFor();
  await passphraseField(page).fill("too short");
  await button(page, "Store on my Keep").click();
  await page.getByText("Use at least 12 characters.").first().waitFor();
  // The message fades in; scanned mid-fade its colour is not the one it settles on.
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== "running"),
  );
  const isShortRefused =
    (await passphraseField(page).getAttribute("aria-invalid")) === "true";
  const formViolations = await violations(page, tags);
  await passphraseField(page).fill(OLD_PASSPHRASE);
  await button(page, "Store on my Keep").click();
  const stored = page.getByText(STORED, { exact: true });
  await stored.waitFor();
  await passphraseField(page).fill(PASSPHRASE);
  await button(page, "Store on my Keep").click();
  // A store that succeeds empties the field; the banner was already there.
  await page.waitForFunction(
    () =>
      document.querySelector<HTMLInputElement>('input[type="password"]')
        ?.value === "",
  );
  await stored.waitFor();
  return {
    isShortRefused,
    stored: await stored.count(),
    violations: [...formViolations, ...(await violations(page, tags))],
  };
}

async function restoreByBundle(page: Page, tags: string[]) {
  await openCoatOfArms(page);
  await button(page, "I already have an account").click();
  await page
    .getByRole("radio", { name: "Recovery bundle", exact: true })
    .click();
  const neither = await page.getByText(/cannot be restored/).count();
  await page.getByLabel("Recovery name", { exact: true }).fill(ALIAS);
  // The passphrase before the change: its bundle was deleted with the change.
  await passphraseField(page).fill(OLD_PASSPHRASE);
  await button(page, "Restore my account").click();
  const notFound = page.getByText(NOT_FOUND);
  await notFound.waitFor();
  const isOldBundleGone = (await notFound.count()) > 0;
  const formViolations = await violations(page, tags);
  await passphraseField(page).fill(PASSPHRASE);
  await button(page, "Restore my account").click();
  return { neither, isOldBundleGone, violations: formViolations };
}

/** A second browser profile, online: a bundle cannot be found without the Keep. */
export async function bundleRestoreEvidence(
  browser: Browser,
  url: string,
  options: { viewport: { width: number; height: number }; tags: string[] },
) {
  const context = await browser.newContext({ viewport: options.viewport });
  try {
    const page = await context.newPage();
    await page.goto(url);
    const restored = await restoreByBundle(page, options.tags);
    // Restored and synced: the masked coat of arms, then the named one.
    const alias = page.getByRole("heading", { name: ALIAS, exact: true });
    await alias.waitFor();
    const restoredViolations = await violations(page, options.tags);
    return {
      ...restored,
      violations: [...restored.violations, ...restoredViolations],
      aliasAfterSync: await alias.count(),
      namedAfterSync: await namedShown(page),
    };
  } finally {
    await context.close();
  }
}
