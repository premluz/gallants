// What the Gallant does in the browser for the TEST-024 run, where only their own key
// can sign: accept a Summons, write a Report, answer a Muster, ask to join a Circle. Each ends once the Keep
// holds it, so what the run plays next on the Keep finds it there.
import type { Page } from "playwright";
import { CIRCLE_COPY } from "../src/circles/circleCopy.ts";
import { DISPATCH_COPY } from "../src/dispatch/dispatchCopy.ts";
import { button, toSummons } from "./dispatchPages.ts";
import { waitFor } from "./noticePages.ts";
import { answerGoing, questsWith, withTitle } from "./questPages.ts";
import { fillReport } from "./reportFlows.ts";

const SYNC = "Sync now";
const OPEN_FORM = "Report a need to this Chapter";
const SAVE = "Save the Report";
const CIRCLES = "Circles";
const VISOR_UP = "Visor up";
const JOIN = "Join";

/** Syncs until the Keep holds what the device wrote. */
async function sentWhen(
  page: Page,
  what: string,
  onKeep: () => Promise<boolean>,
): Promise<void> {
  await waitFor(what, async () => {
    await button(page, SYNC).click();
    return (await onKeep()) ? true : null;
  });
}

const circles = (page: Page) =>
  page.getByRole("tab", { name: CIRCLES, exact: true }).click();

export async function acceptSummons(
  page: Page,
  onKeep: () => Promise<boolean>,
): Promise<void> {
  await toSummons(page);
  await button(page, DISPATCH_COPY.mine.accept).click();
  await sentWhen(page, "the acceptance on the Keep", onKeep);
}

export async function writeReport(
  page: Page,
  description: string,
  onKeep: () => Promise<boolean>,
): Promise<void> {
  await circles(page);
  await page.getByRole("listitem").first().click();
  await button(page, OPEN_FORM).click();
  await fillReport(page, description);
  await button(page, SAVE).click();
  await sentWhen(page, "the Gallant's Report on the Keep", onKeep);
}

export async function answerMuster(
  page: Page,
  title: string,
  onKeep: () => Promise<boolean>,
): Promise<void> {
  await questsWith(page, withTitle(title));
  await answerGoing(page, title);
  await circles(page);
  await sentWhen(page, "the Muster answer on the Keep", onKeep);
}

/** Asks to join a second Circle by its code, visor up. */
export async function askToJoin(
  page: Page,
  code: string,
  onKeep: () => Promise<boolean>,
): Promise<void> {
  await circles(page);
  await page.getByRole("textbox", { name: CIRCLE_COPY.join.code }).fill(code);
  await page.getByRole("radio", { name: VISOR_UP, exact: true }).click();
  await button(page, JOIN).click();
  await sentWhen(page, "the request to join on the Keep", onKeep);
}
