// TEST-025, account deletion (ADR-034, decisions 1 to 6): a member with a recovery
// bundle, a push registration and a second device deletes the account offline. The
// device waits, then wipes itself once the Keep is in reach; the Keep is left with
// verifiable tombstones, no bundle and no registration, and the second device drops
// the coat of arms at its next sync. Everyone here is invented.
import type { LocalKeep } from "@gallants/keep/testing";
import { parseEvent, verifyEvent } from "@gallants/protocol";
import type { Browser, BrowserContext, Page } from "playwright";
import { DELETION_COPY } from "../src/account/deletionCopy.ts";
import { NOTICE_COPY } from "../src/notices/noticeCopy.ts";
import { NOT_FOUND, PASSPHRASE, storeBundle } from "./bundleFlows.ts";
import {
  openNotifications,
  standInPushService,
  toggle,
  waitFor,
} from "./noticePages.ts";
import {
  ALIAS,
  openCoatOfArms,
  registerOffline,
  violations,
} from "./offlineFlows.ts";

type Flow = { viewport: { width: number; height: number }; tags: string[] };

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true });
const UNFINISHED = "Finish your coat of arms";

async function syncNow(page: Page): Promise<void> {
  await button(page, "Sync now").click();
  await page.getByText("Up to date with your Keep.", { exact: true }).waitFor();
}

/** A second device of the same member, restored from the phrase and synced. */
async function secondDevice(
  context: BrowserContext,
  url: string,
  phrase: string,
) {
  const page = await context.newPage();
  await page.goto(url);
  await openCoatOfArms(page);
  await button(page, "I already have an account").click();
  await page.getByRole("textbox", { name: "Recovery phrase" }).fill(phrase);
  await button(page, "Restore my account").click();
  await heading(page, UNFINISHED).waitFor();
  await syncNow(page);
  await heading(page, ALIAS).waitFor();
  return page;
}

/**
 * What the Keep holds: events with the alias, tombstones, registrations. Counted,
 * because other flows of the evidence run leave members of the same alias there.
 */
async function onKeep(keep: LocalKeep) {
  const bodies = await keep.filed();
  const tombstones = bodies
    .map((body) => parseEvent(JSON.parse(body)))
    .filter((event) => event !== null && event.payload === null);
  return {
    withAlias: bodies.filter((body) => body.includes(ALIAS)).length,
    tombstones: tombstones.length,
    areTombstonesValid: tombstones.every(
      (event) => verifyEvent(event).status === "valid",
    ),
    pushDevices: (await keep.push?.devices())?.length ?? 0,
  };
}

/** Deleted with the network off: the device only waits, and says for what. */
async function deleteOffline(page: Page, context: BrowserContext, flow: Flow) {
  await openCoatOfArms(page);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await button(page, DELETION_COPY.open).click();
  await button(page, DELETION_COPY.action).click();
  await heading(page, DELETION_COPY.waitingHeading).waitFor();
  await page.getByText(DELETION_COPY.unreachable, { exact: true }).waitFor();
  return {
    waitingOffline: await page.getByText(/waiting for your Keep\.$/).count(),
    tabsWhileWaiting: await page.getByRole("tab").count(),
    violations: await violations(page, flow.tags),
  };
}

async function finishOnline(page: Page, context: BrowserContext) {
  await context.setOffline(false);
  const done = page.getByText(DELETION_COPY.done, { exact: true });
  // The page hears the network return and tries by itself; the button is the fallback.
  const retry = button(page, DELETION_COPY.retry);
  await Promise.race([
    done.waitFor(),
    retry.click().then(() => done.waitFor()),
  ]);
  // Counted before the reload: a fresh start makes its own empty databases again.
  const databasesLeft = await page.evaluate(
    async () => (await indexedDB.databases()).length,
  );
  await page.reload();
  await openCoatOfArms(page);
  await heading(page, "Join the Order").waitFor();
  return {
    accountAfterReload: await heading(page, ALIAS).count(),
    databasesLeft,
  };
}

/** A clean browser asks the Keep for the bundle by its name and passphrase. */
async function isBundleGone(browser: Browser, url: string, flow: Flow) {
  const context = await browser.newContext({ viewport: flow.viewport });
  try {
    const page = await context.newPage();
    await page.goto(url);
    await openCoatOfArms(page);
    await button(page, "I already have an account").click();
    await page
      .getByRole("radio", { name: "Recovery bundle", exact: true })
      .click();
    await page.getByLabel("Recovery name", { exact: true }).fill(ALIAS);
    await page.getByLabel("Passphrase", { exact: true }).fill(PASSPHRASE);
    await button(page, "Restore my account").click();
    await page.getByText(NOT_FOUND).waitFor();
    return true;
  } finally {
    await context.close();
  }
}

async function registered(page: Page, keep: LocalKeep, flow: Flow) {
  const { phrase } = await registerOffline(page, flow.tags);
  await syncNow(page);
  await storeBundle(page, flow.tags);
  await openNotifications(page);
  await standInPushService(page);
  await toggle(page, NOTICE_COPY.push.isOn, true);
  await waitFor("two push registrations", async () =>
    ((await keep.push?.devices())?.length ?? 0) >= 2 ? true : null,
  );
  return phrase;
}

export async function erasureEvidence(
  browser: Browser,
  url: string,
  keep: LocalKeep,
  flow: Flow,
) {
  const first = await browser.newContext({ viewport: flow.viewport });
  const second = await browser.newContext({ viewport: flow.viewport });
  try {
    const start = await onKeep(keep);
    const page = await first.newPage();
    await page.goto(url);
    const phrase = await registered(page, keep, flow);
    const other = await secondDevice(second, url, phrase);
    const before = await onKeep(keep);
    const waiting = await deleteOffline(page, first, flow);
    const whileOffline = await onKeep(keep);
    const wiped = await finishOnline(page, first);
    const after = await onKeep(keep);
    await button(other, "Sync now").click();
    await heading(other, UNFINISHED).waitFor();
    return {
      start,
      before,
      waiting,
      isKeptWhileOffline: whileOffline.withAlias === before.withAlias,
      wiped,
      after,
      isBundleGone: await isBundleGone(browser, url, flow),
      aliasOnSecondDevice: await heading(other, ALIAS).count(),
    };
  } finally {
    await first.close();
    await second.close();
  }
}
