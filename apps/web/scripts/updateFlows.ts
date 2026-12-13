// TASK-075, REQ-136: a new version of the app waits. It is applied when the member
// agrees, with what the device has not sent yet still there, or when the app next
// starts with no page of it open. It never replaces a page in use.
import { rmSync } from "node:fs";
import type { Browser, BrowserContext, Page } from "playwright";
import {
  ALIAS,
  openCoatOfArms,
  registerOffline,
  syncWhenOnline,
  violations,
} from "./offlineFlows.ts";
import { OUT_DIR, VIEWPORT, WCAG_TAGS } from "./screenScans.ts";
import { NEXT_MARK, nextVersion, serveVersion } from "./updateVersions.ts";

const READY = "An update is ready";
const AGREE = "Update now";
type Device = { context: BrowserContext; page: Page };

async function firstVisit(browser: Browser, url: string): Promise<Device> {
  const context = await browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();
  await page.goto(url);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  return { context, page };
}

const isNext = (page: Page) =>
  page.evaluate(
    (mark) => document.querySelector(`meta[name="${mark}"]`) !== null,
    NEXT_MARK,
  );
const notice = (page: Page) => page.getByText(READY, { exact: true });

/** Reloads onto a server that now holds the next version: it must only be offered. */
async function offered(page: Page) {
  await page.reload();
  await notice(page).waitFor();
  return { isStillFirst: !(await isNext(page)) };
}

async function agree(page: Page) {
  await page.screenshot({ path: `${OUT_DIR}update-ready.png` });
  const found = await violations(page, WCAG_TAGS);
  await page.getByRole("button", { name: AGREE, exact: true }).click();
  await page.waitForFunction(
    (mark) => document.querySelector(`meta[name="${mark}"]`) !== null,
    NEXT_MARK,
  );
  await openCoatOfArms(page);
  const alias = page.getByRole("heading", { name: ALIAS, exact: true });
  await alias.waitFor();
  return {
    violations: found,
    aliasAfterUpdate: await alias.count(),
    noticesAfterUpdate: await notice(page).count(),
  };
}

/** The app is closed and started again: the next version is there, unasked. */
async function idleStart({ context, page }: Device, url: string) {
  await page.close();
  const again = await context.newPage();
  await again.goto(url);
  await again.getByRole("heading", { level: 1 }).waitFor();
  return { isNext: await isNext(again), notices: await notice(again).count() };
}

export async function updateEvidence(browser: Browser, keep: string) {
  const next = nextVersion();
  let server = await serveVersion(null, null);
  try {
    const { url } = server;
    const agreeing = await firstVisit(browser, url);
    const idle = await firstVisit(browser, url);
    // Written with no Keep in reach, so it waits in the outbox across the update.
    await agreeing.context.setOffline(true);
    await registerOffline(agreeing.page, WCAG_TAGS);
    await agreeing.context.setOffline(false);
    await server.close();
    server = await serveVersion(next, null);
    const waiting = await offered(agreeing.page);
    const idleWaiting = await offered(idle.page);
    const applied = await agree(agreeing.page);
    await server.close();
    server = await serveVersion(next, keep);
    const sync = await syncWhenOnline(agreeing.page, agreeing.context);
    const started = await idleStart(idle, url);
    await agreeing.context.close();
    await idle.context.close();
    return { waiting, idleWaiting, applied, sync, started };
  } finally {
    await server.close();
    rmSync(next, { recursive: true });
  }
}

type Run = Awaited<ReturnType<typeof updateEvidence>>;

export function updateProblems(run: Run): string[] {
  const checks: readonly [boolean, string][] = [
    [run.waiting.isStillFirst, "a new version replaced a page in use"],
    [run.idleWaiting.isStillFirst, "a new version replaced a second page"],
    [run.applied.aliasAfterUpdate === 1, "the account is gone after an update"],
    [run.applied.noticesAfterUpdate === 0, "the notice stays after an update"],
    [run.applied.violations.length === 0, "the update notice fails the scan"],
    [run.sync.unreachableOffline > 0, "nothing waited to be sent"],
    [run.sync.upToDateOnline === 1, "what waited was not sent after an update"],
    [run.started.isNext, "an idle start did not bring the new version"],
    [run.started.notices === 0, "an idle start still offers the update"],
  ];
  return checks.filter(([holds]) => !holds).map(([, problem]) => problem);
}
