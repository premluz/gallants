// EXP-001 evidence: serves the production build, then screenshots every screen in every
// appearance, scans each with axe for WCAG 2.2 AA, checks installability and starts the
// app with the network off. Prints a JSON report; throws (non-zero exit) on any failure.
// Run `pnpm run build` first.

import { startLocalKeep } from "@gallants/keep/testing";
import { type Browser, chromium, type Page } from "playwright";
import { preview } from "vite";
import { KEEP_PATH, ORDER_ROOT_KEY } from "../src/order.ts";
import {
  isAvailabilityKept,
  setAvailabilityOffline,
} from "./availabilityFlows.ts";
import { bundleRestoreEvidence, storeBundle } from "./bundleFlows.ts";
import { circleEvidence, circleProblems } from "./circleFlows.ts";
import {
  ALIAS,
  offerOffline,
  registerOffline,
  restoreEvidence,
  syncWhenOnline,
} from "./offlineFlows.ts";
import { orderSeed, SEEDED_CRAFT } from "./orderSeed.ts";
import { raiseVisorOffline } from "./personaFlows.ts";
import {
  editOffline,
  isCraftOffered,
  pickSeededCraft,
} from "./profileFlows.ts";
import { reportProblems } from "./reportChecks.ts";
import { reportEvidence } from "./reportFlows.ts";
import {
  installabilityErrors,
  OUT_DIR,
  scanAll,
  VIEWPORT,
  WCAG_TAGS,
} from "./screenScans.ts";

const APP_ROOT = decodeURIComponent(new URL("..", import.meta.url).pathname);
const PORT = 4173;
const OFFLINE_VIDEO = "offline-start.webm";

// Loads once online so the service worker installs and takes control, then reloads with
// the network cut. The context records video: the "recording of an offline start".
async function offlineStart(browser: Browser, url: string) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    recordVideo: { dir: OUT_DIR, size: VIEWPORT },
  });
  const page = await context.newPage();
  // axe-core opens a helper page to finish its run; that page records a video too.
  const helperPages: Page[] = [];
  context.on("page", (helper) => helperPages.push(helper));
  await page.goto(url);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const installErrors = await installabilityErrors(page);
  await context.setOffline(true);
  const response = await page.reload();
  const heading = page.getByRole("heading", { level: 1, name: "Gallants" });
  await heading.waitFor();
  await page.getByRole("tab", { name: "Calls for Aid", exact: true }).click();
  // navigator.onLine is unreliable under emulation; prove the network is really cut by
  // fetching a URL the service worker never cached.
  const isNetworkCut = await page.evaluate(() =>
    fetch(`/not-cached-${Date.now()}`).then(
      () => false,
      () => true,
    ),
  );
  await page.screenshot({ path: `${OUT_DIR}offline-start.png` });
  const offer = await offerOffline(page, WCAG_TAGS);
  const { phrase, ...registration } = await registerOffline(page, WCAG_TAGS);
  // TASK-038: offline and never synced, the list is the one bundled with the build.
  const isSeededCraftOfferedOffline = await isCraftOffered(
    page,
    SEEDED_CRAFT.label,
  );
  const edit = await editOffline(page, WCAG_TAGS);
  const availability = await setAvailabilityOffline(page, WCAG_TAGS);
  const named = await raiseVisorOffline(page, WCAG_TAGS, ALIAS);
  const sync = await syncWhenOnline(page, context);
  const seededCraftAfterSync = await pickSeededCraft(page, SEEDED_CRAFT.label);
  const bundle = await storeBundle(page, WCAG_TAGS);
  const video = page.video();
  await context.close();
  if (video === null) throw new Error("the offline context recorded no video");
  await video.saveAs(`${OUT_DIR}${OFFLINE_VIDEO}`);
  await video.delete();
  for (const helper of helperPages) await helper.video()?.delete();
  const servedByWorker = response?.fromServiceWorker() ?? false;
  return {
    installErrors,
    isNetworkCut,
    servedByWorker,
    startedOffline: isNetworkCut && servedByWorker,
    offer,
    registration,
    edit,
    availability,
    named,
    sync,
    bundle,
    isSeededCraftOfferedOffline,
    seededCraftAfterSync,
    phrase,
    video: OFFLINE_VIDEO,
  };
}

async function main() {
  // An in-memory Keep behind the app's own origin, where a deployment's proxy puts it.
  const keep = await startLocalKeep(ORDER_ROOT_KEY, orderSeed());
  const toKeep = {
    target: keep.url,
    rewrite: (path: string) => path.slice(KEEP_PATH.length),
  };
  const server = await preview({
    root: APP_ROOT,
    preview: { port: PORT, strictPort: true, proxy: { [KEEP_PATH]: toKeep } },
  });
  const url = server.resolvedUrls?.local[0];
  if (url === undefined) throw new Error("vite preview reported no local URL");
  const browser = await chromium.launch();
  try {
    const scans = await scanAll(browser, url);
    // The phrase stays out of the printed report.
    const { phrase, ...offline } = await offlineStart(browser, url);
    const flow = { viewport: VIEWPORT, tags: WCAG_TAGS };
    const restore = await restoreEvidence(browser, url, phrase, flow);
    const bundleRestore = await bundleRestoreEvidence(browser, url, flow);
    const circles = await circleEvidence(browser, url, keep.url, flow);
    const reports = await reportEvidence(browser, url, keep.url, flow);
    const report = {
      url,
      viewport: VIEWPORT,
      wcagTags: WCAG_TAGS,
      scans,
      offline,
      restore,
      bundleRestore,
      circles,
      reports,
    };
    console.log(JSON.stringify(report, null, 2));
    const failures = scans.filter((s) => s.violations.length > 0);
    if (
      failures.length > 0 ||
      circleProblems(circles).length > 0 ||
      reportProblems(reports).length > 0 ||
      offline.installErrors.length > 0 ||
      !offline.startedOffline ||
      offline.offer.offersAfterReload !== 1 ||
      offline.offer.violations.length > 0 ||
      !offline.registration.isPhraseComplete ||
      offline.registration.aliasAfterReload !== 1 ||
      offline.registration.violations.length > 0 ||
      !restore.isWrongPhraseRefused ||
      restore.accountAfterReload !== 1 ||
      restore.violations.length > 0 ||
      offline.sync.upToDateOnline !== 1 ||
      restore.aliasAfterSync !== 1 ||
      offline.edit.addedAfterReload !== 1 ||
      offline.edit.removedAfterReload !== 0 ||
      offline.edit.areaAfterReload !== 1 ||
      offline.edit.violations.length > 0 ||
      restore.editedCraftAfterSync !== 1 ||
      !isAvailabilityKept(offline.availability.afterReload) ||
      offline.availability.violations.length > 0 ||
      !isAvailabilityKept(restore.availabilityAfterSync) ||
      offline.named.namedAfterReload !== 1 ||
      offline.named.nameOnMasked !== 0 ||
      offline.named.aliasOnNamed !== 0 ||
      offline.named.isNamedAvailableNow ||
      offline.named.violations.length > 0 ||
      restore.namedAfterSync !== 1 ||
      offline.isSeededCraftOfferedOffline ||
      offline.seededCraftAfterSync !== 1 ||
      !offline.bundle.isShortRefused ||
      offline.bundle.stored !== 1 ||
      offline.bundle.violations.length > 0 ||
      bundleRestore.neither !== 1 ||
      !bundleRestore.isOldBundleGone ||
      bundleRestore.aliasAfterSync !== 1 ||
      bundleRestore.namedAfterSync !== 1 ||
      bundleRestore.violations.length > 0
    ) {
      throw new Error(
        `EXP-001 evidence failed: ${failures.length} scans with violations, install errors [${offline.installErrors.join(", ")}], started offline: ${offline.startedOffline}, offer: ${JSON.stringify(offline.offer)}, registration: ${JSON.stringify(offline.registration)}, edit: ${JSON.stringify(offline.edit)}, availability: ${JSON.stringify(offline.availability)}, named: ${JSON.stringify(offline.named)}, sync: ${JSON.stringify(offline.sync)}, restore: ${JSON.stringify(restore)}, bundle: ${JSON.stringify(offline.bundle)}, bundle restore: ${JSON.stringify(bundleRestore)}, circles: ${circleProblems(circles).join(", ")}, reports: ${reportProblems(reports).join(", ")}, Keep log: ${JSON.stringify(keep.log)}`,
      );
    }
  } finally {
    await browser.close();
    await server.close();
    keep.close();
  }
}

await main();
