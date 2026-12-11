// TEST-016 in browsers against a Keep (ADR-023): a Marshal matches offline and summons
// three members; one accepts and reads the address only after the confirmation, one
// declines, one never answers; notes pass both ways; the reporter's feedback through
// the private link records the Deed.
import type { Browser, Page } from "playwright";
import { statusLinkOf } from "../src/reports/statusLink.ts";
import { syncUntil } from "./circleFlows.ts";
import { deedsOnKeep, openCallFor } from "./dispatchHarness.ts";
import {
  ADDRESS,
  type At,
  button,
  candidate,
  type Member,
  NEED,
  PEOPLE,
  PHONE,
  sent,
  toCall,
  toSummons,
} from "./dispatchPages.ts";
import { syncOnce } from "./memberReportFlows.ts";
import { scanOpenPage } from "./screenScans.ts";

const REPLY_WINDOW_PASSED_MS = 31 * 60 * 1000;
const HOLDS_A_CALL = /^Dispatch console \([1-9]\d* open\)$/;

/** With no connection: the candidates, then a Summons to each of the three. */
async function summonOffline(page: Page, names: readonly string[]) {
  await page.context().setOffline(true);
  await toCall(page);
  const shown: string[] = [];
  for (const name of Object.values(PEOPLE)) {
    if ((await candidate(page, name).count()) > 0) shown.push(name);
  }
  for (const name of names) {
    await button(page, `Summon ${name}`).click();
    await sent(page, name).waitFor();
  }
  await page.context().setOffline(false);
  await syncOnce(page);
  return shown;
}

/** The Gallant accepts and releases a number; the address is not on the page yet. */
async function accept(page: Page) {
  await toSummons(page);
  await page.getByRole("textbox", { name: /^Contact to release/ }).fill(PHONE);
  await button(page, "Accept").click();
  await page.getByText("Accepted, waiting for a Marshal's device").waitFor();
  const addressBeforeConfirmation = await page.getByText(ADDRESS).count();
  await syncOnce(page);
  return addressBeforeConfirmation;
}

async function decline(page: Page) {
  await toSummons(page);
  await button(page, "Decline").click();
  await syncOnce(page);
}

/** Notes both ways; the Gallant's page is scanned with the thread and address on it. */
async function exchangeNotes(marshal: Page, gallant: Page) {
  const name = PEOPLE.accepts;
  await toCall(marshal);
  await button(marshal, `Notes with ${name}`).click();
  await marshal.getByRole("textbox", { name: "Note" }).fill("Ring twice");
  await button(marshal, "Send the note").click();
  await syncOnce(marshal);
  await syncUntil(gallant, gallant.getByText("Ring twice", { exact: true }));
  await gallant
    .getByRole("textbox", { name: "Note", exact: true })
    .fill("On my way");
  await button(gallant, "Send the note").click();
  await gallant.getByText("On my way", { exact: true }).waitFor();
  const scans = await scanOpenPage(gallant, "summons");
  await syncOnce(gallant);
  await syncOnce(marshal);
  await toCall(marshal);
  await button(marshal, `Notes with ${name}`).click();
  const reached = await marshal.getByText("On my way", { exact: true }).count();
  return { scans, bothWays: reached > 0 };
}

async function markDone(page: Page) {
  await button(page, "Mark the help as done").click();
  await page.getByText("Help given", { exact: true }).waitFor();
  await syncOnce(page);
}

/** The reporter says help arrived, on the private status page. */
async function giveFeedback(browser: Browser, at: At, code: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(statusLinkOf(at.url, code));
  await button(page, "Yes, help arrived").click();
  await page.getByText("You said whether help arrived").waitFor();
  await context.close();
}

const lineOf = async (page: Page, name: string) =>
  (await sent(page, name).textContent()) ?? "";

/** Past the reply time on the Marshal's clock: each Summons' state, and who is next. */
async function afterReplyTime(page: Page) {
  await page.clock.setFixedTime(Date.now() + REPLY_WINDOW_PASSED_MS);
  await toCall(page);
  const states = {
    accepted: await lineOf(page, PEOPLE.accepts),
    declined: await lineOf(page, PEOPLE.declines),
    silent: await lineOf(page, PEOPLE.silent),
  };
  const nextProposed = (await candidate(page, PEOPLE.next).count()) > 0;
  const scans = await scanOpenPage(page, "dispatch");
  return { states, nextProposed, scans };
}

export async function summonsToDeed(
  browser: Browser,
  at: At,
  people: { marshal: Member; accepts: Member; declines: Member },
) {
  const { marshal, accepts, declines } = people;
  const { code } = await openCallFor(at.keep, at.warden, NEED);
  // The console's button shows on the grant alone; its count proves the Call arrived.
  await syncUntil(marshal.page, button(marshal.page, HOLDS_A_CALL));
  // Going offline with a sync still in flight would fail it, so one runs to its end.
  await syncOnce(marshal.page);
  const summoned = [PEOPLE.accepts, PEOPLE.declines, PEOPLE.silent];
  const candidatesOffline = await summonOffline(marshal.page, summoned);
  const addressBeforeConfirmation = await accept(accepts.page);
  await decline(declines.page);
  await syncOnce(marshal.page);
  await syncUntil(accepts.page, accepts.page.getByText("Where to go"));
  const addressAfterConfirmation = await accepts.page
    .getByText(ADDRESS)
    .count();
  const late = await afterReplyTime(marshal.page);
  const notes = await exchangeNotes(marshal.page, accepts.page);
  await markDone(accepts.page);
  await syncOnce(marshal.page);
  const deedsBeforeFeedback = (await deedsOnKeep(at.keep)).length;
  await giveFeedback(browser, at, code);
  await syncOnce(marshal.page);
  await toCall(marshal.page);
  await sent(marshal.page, PEOPLE.accepts)
    .filter({ hasText: "Deed recorded" })
    .waitFor();
  return {
    candidatesOffline,
    addressBeforeConfirmation,
    addressAfterConfirmation,
    ...late,
    notes,
    deedsBeforeFeedback,
    deeds: await deedsOnKeep(at.keep),
    gallant: accepts.me,
  };
}
