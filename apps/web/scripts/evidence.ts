// EXP-001 evidence: serves the production build, then screenshots every screen in every
// appearance, scans each with axe for WCAG 2.2 AA, checks installability and starts the
// app with the network off. Prints a JSON report; throws (non-zero exit) on any failure.
// Run `pnpm run build` first.

import { siteHeaders } from "@gallants/keep/site-headers";
import { DEFAULT_INTAKE, startLocalKeep } from "@gallants/keep/testing";
import { chromium } from "playwright";
import { preview } from "vite";
import { KEEP_PATH } from "../src/order.ts";
import { isAvailabilityKept } from "./availabilityFlows.ts";
import { bundleRestoreEvidence } from "./bundleFlows.ts";
import { circleEvidence, circleProblems } from "./circleFlows.ts";
import { ORDER_ROOT_KEY } from "./devOrder.ts";
import { erasureProblems } from "./erasureChecks.ts";
import { erasureEvidence } from "./erasureFlows.ts";
import { headerProblems } from "./headerChecks.ts";
import { restoreEvidence } from "./offlineFlows.ts";
import { offlineStart } from "./offlineStart.ts";
import { orderSeed } from "./orderSeed.ts";
import { reportProblems } from "./reportChecks.ts";
import { reportEvidence } from "./reportFlows.ts";
import { scanAll, VIEWPORT, WCAG_TAGS } from "./screenScans.ts";
import { updateEvidence, updateProblems } from "./updateFlows.ts";

const APP_ROOT = decodeURIComponent(new URL("..", import.meta.url).pathname);
const PORT = 4173;

async function main() {
  // An in-memory Keep behind the app's own origin, where a deployment's proxy puts it.
  const keep = await startLocalKeep(
    ORDER_ROOT_KEY,
    orderSeed(),
    DEFAULT_INTAKE,
    true,
  );
  const toKeep = {
    target: keep.url,
    rewrite: (path: string) => path.slice(KEEP_PATH.length),
  };
  const server = await preview({
    root: APP_ROOT,
    preview: {
      port: PORT,
      strictPort: true,
      proxy: { [KEEP_PATH]: toKeep },
      headers: siteHeaders(),
    },
  });
  const url = server.resolvedUrls?.local[0];
  if (url === undefined) throw new Error("vite preview reported no local URL");
  const browser = await chromium.launch();
  try {
    const headers = await headerProblems(browser, url);
    const update = await updateEvidence(browser, keep.url);
    const scans = await scanAll(browser, url);
    // The phrase stays out of the printed report.
    const { phrase, ...offline } = await offlineStart(browser, url);
    const flow = { viewport: VIEWPORT, tags: WCAG_TAGS };
    const restore = await restoreEvidence(browser, url, phrase, flow);
    const bundleRestore = await bundleRestoreEvidence(browser, url, flow);
    const circles = await circleEvidence(browser, url, keep.url, flow);
    if (keep.push === null) throw new Error("the local Keep has no push");
    const reports = await reportEvidence(
      browser,
      url,
      keep.url,
      flow,
      keep.push,
    );
    const erasure = await erasureEvidence(browser, url, keep, flow);
    const report = {
      url,
      viewport: VIEWPORT,
      wcagTags: WCAG_TAGS,
      headers,
      update,
      scans,
      offline,
      restore,
      bundleRestore,
      circles,
      reports,
      erasure,
    };
    console.log(JSON.stringify(report, null, 2));
    const failures = scans.filter((s) => s.violations.length > 0);
    if (
      failures.length > 0 ||
      headers.length > 0 ||
      updateProblems(update).length > 0 ||
      circleProblems(circles).length > 0 ||
      reportProblems(reports).length > 0 ||
      erasureProblems(erasure).length > 0 ||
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
        `EXP-001 evidence failed: ${failures.length} scans with violations, headers: ${headers.join("; ")}, update: ${updateProblems(update).join("; ")}, install errors [${offline.installErrors.join(", ")}], started offline: ${offline.startedOffline}, offer: ${JSON.stringify(offline.offer)}, registration: ${JSON.stringify(offline.registration)}, edit: ${JSON.stringify(offline.edit)}, availability: ${JSON.stringify(offline.availability)}, named: ${JSON.stringify(offline.named)}, sync: ${JSON.stringify(offline.sync)}, restore: ${JSON.stringify(restore)}, bundle: ${JSON.stringify(offline.bundle)}, bundle restore: ${JSON.stringify(bundleRestore)}, circles: ${circleProblems(circles).join(", ")}, reports: ${reportProblems(reports).join(", ")}, erasure: ${erasureProblems(erasure).join(", ")}, Keep log: ${JSON.stringify(keep.log)}`,
      );
    }
  } finally {
    await browser.close();
    await server.close();
    keep.close();
  }
}

await main();
