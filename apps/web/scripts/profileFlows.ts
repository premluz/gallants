// TASK-035 evidence: a member edits the coat of arms with the network off: one craft
// added with a level, one given up, the area changed. It is still so after a reload.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "playwright";

export const EDITED_CRAFT = "First aid: Expert";
const REMOVED_CRAFT = /^Carpentry: /;
const NEW_AREA = "Fenwick Cross";

async function choose(page: Page, label: string, option: string) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

export async function editOffline(page: Page, tags: string[]) {
  await page
    .getByRole("button", { name: "Edit coat of arms", exact: true })
    .click();
  // A searchable selector's trigger is a button, not a combobox.
  await page.getByRole("button", { name: /^Add a craft/ }).click();
  await page.getByRole("option", { name: "First aid", exact: true }).click();
  await choose(page, "First aid", "Expert");
  await page
    .getByRole("button", { name: "Remove Carpentry", exact: true })
    .click();
  await choose(page, "Your area", NEW_AREA);
  const axe = await new AxeBuilder({ page }).withTags(tags).analyze();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  const added = page.getByText(EDITED_CRAFT, { exact: true });
  await added.waitFor();
  await page.reload();
  await page.getByRole("tab", { name: "Coat of arms", exact: true }).click();
  await added.waitFor();
  return {
    addedAfterReload: await added.count(),
    removedAfterReload: await page.getByText(REMOVED_CRAFT).count(),
    areaAfterReload: await page.getByText(NEW_AREA, { exact: true }).count(),
    violations: axe.violations.map((v) => v.id),
  };
}
