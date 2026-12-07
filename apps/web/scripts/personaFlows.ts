// TASK-037 evidence: with the network off a member raises the visor, giving a real name
// for a second coat of arms. After a reload each coat of arms shows only its own name,
// and the named one has none of the masked one's availability.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "playwright";

// An invented person, like every name in the fixtures.
const NAME = "Ines Marlowe";
const CHOICES = [
  ["Your first craft", "Driving"],
  ["How well you know it", "Expert"],
  ["Your area", "Millbrook"],
] as const;

async function violations(page: Page, tags: string[]): Promise<string[]> {
  const axe = await new AxeBuilder({ page }).withTags(tags).analyze();
  return axe.violations.map((v) => v.id);
}

function heading(page: Page, name: string) {
  return page.getByRole("heading", { name, exact: true });
}

async function raiseVisor(page: Page) {
  await page.getByRole("radio", { name: "Visor up", exact: true }).click();
}

/** How many times the real name heads the named coat of arms on this device. */
export async function namedShown(page: Page): Promise<number> {
  await raiseVisor(page);
  await heading(page, NAME).waitFor();
  return heading(page, NAME).count();
}

export async function raiseVisorOffline(
  page: Page,
  tags: string[],
  alias: string,
) {
  await raiseVisor(page);
  await heading(page, "Raise your visor").waitFor();
  const formViolations = await violations(page, tags);
  await page.getByRole("textbox", { name: "Real name" }).fill(NAME);
  for (const [label, option] of CHOICES) {
    await page.getByRole("combobox", { name: label }).click();
    await page.getByRole("option", { name: option, exact: true }).click();
  }
  await page
    .getByRole("button", { name: "Save my named coat of arms", exact: true })
    .click();
  await heading(page, NAME).waitFor();
  const viewViolations = await violations(page, tags);
  await page.reload();
  await page.getByRole("tab", { name: "Coat of arms", exact: true }).click();
  await heading(page, alias).waitFor();
  const nameOnMasked = await page.getByText(NAME).count();
  const namedAfterReload = await namedShown(page);
  const now = page.getByRole("switch", { name: "Available now", exact: true });
  return {
    namedAfterReload,
    nameOnMasked,
    aliasOnNamed: await page.getByText(alias).count(),
    // The masked persona switched this on in the availability flow; the named did not.
    isNamedAvailableNow: await now.isChecked(),
    violations: [...formViolations, ...viewViolations],
  };
}
