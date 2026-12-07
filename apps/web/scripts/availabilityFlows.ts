// TASK-036 evidence: with the network off a member turns "available now" on, sets
// "away until" and changes the weekly pattern. It is still so after a reload.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "playwright";

// Far enough ahead that the run never meets it.
const AWAY_UNTIL = "2031-03-14";
const AWAY_SHOWN = "March 14, 2031";
const DAY = "Saturday";
const PART = "Morning";

async function violations(page: Page, tags: string[]): Promise<string[]> {
  const axe = await new AxeBuilder({ page }).withTags(tags).analyze();
  return axe.violations.map((v) => v.id);
}

/** What the coat of arms screen shows of the availability set below. */
export async function availabilityShown(page: Page) {
  const now = page.getByRole("switch", { name: "Available now", exact: true });
  await now.waitFor();
  const away = page.getByRole("combobox", { name: /^Away until/ });
  return {
    isAvailableNow: await now.isChecked(),
    awayUntil: await away.inputValue(),
    weekDays: await page.getByText(DAY, { exact: true }).count(),
    weekParts: await page.getByText(PART, { exact: true }).count(),
  };
}

export function isAvailabilityKept(
  shown: Awaited<ReturnType<typeof availabilityShown>>,
): boolean {
  return (
    shown.isAvailableNow &&
    shown.awayUntil === AWAY_SHOWN &&
    shown.weekDays === 1 &&
    shown.weekParts === 1
  );
}

export async function setAvailabilityOffline(page: Page, tags: string[]) {
  const now = page.getByRole("switch", { name: "Available now", exact: true });
  await now.click();
  const away = page.getByRole("combobox", { name: /^Away until/ });
  await away.fill(AWAY_UNTIL);
  await away.press("Enter");
  const viewViolations = await violations(page, tags);
  const edit = page.getByRole("button", {
    name: "Edit weekly pattern",
    exact: true,
  });
  await edit.click();
  await page.getByRole("combobox", { name: DAY, exact: true }).click();
  await page.getByRole("option", { name: PART, exact: true }).click();
  await page.keyboard.press("Escape");
  const editorViolations = await violations(page, tags);
  await page.getByRole("button", { name: "Save pattern", exact: true }).click();
  // The editor shows the day too, so wait for the view it closes to.
  await edit.waitFor();
  await page.reload();
  await page.getByRole("tab", { name: "Coat of arms", exact: true }).click();
  return {
    afterReload: await availabilityShown(page),
    violations: [...viewViolations, ...editorViolations],
  };
}
