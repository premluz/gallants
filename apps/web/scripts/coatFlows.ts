// Steps on the coat of arms that several evidence flows share.
import type { Page } from "playwright";
import { openCoatOfArms } from "./offlineFlows.ts";

export type Coat = readonly (readonly [label: string, option: string])[];

// An optional field's name ends with Astryx's "optional" mark, so the label is its start.
export async function choose(page: Page, label: string, option: string) {
  await page.getByRole("combobox", { name: new RegExp(`^${label}`) }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

/** Saves a named coat of arms and returns to the Circles tab. */
export async function nameCoat(page: Page, name: string, coat: Coat) {
  await openCoatOfArms(page);
  await page.getByRole("radio", { name: "Visor up", exact: true }).click();
  await page.getByRole("textbox", { name: "Real name" }).fill(name);
  for (const [label, option] of coat) await choose(page, label, option);
  await page
    .getByRole("button", { name: "Save my named coat of arms", exact: true })
    .click();
  await page.getByRole("heading", { name, exact: true }).waitFor();
  await page.getByRole("tab", { name: "Circles", exact: true }).click();
}
