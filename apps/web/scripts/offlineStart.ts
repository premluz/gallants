// The offline start of EXP-001: loads once online so the service worker installs, then
// starts the app with the network cut, and walks the offline flows, on video.
import type { Browser, Page } from "playwright";
import { setAvailabilityOffline } from "./availabilityFlows.ts";
import { storeBundle } from "./bundleFlows.ts";
import {
  ALIAS,
  offerOffline,
  registerOffline,
  syncWhenOnline,
} from "./offlineFlows.ts";
import { SEEDED_CRAFT } from "./orderSeed.ts";
import { raiseVisorOffline } from "./personaFlows.ts";
import {
  editOffline,
  isCraftOffered,
  pickSeededCraft,
} from "./profileFlows.ts";
import {
  installabilityErrors,
  OUT_DIR,
  VIEWPORT,
  WCAG_TAGS,
} from "./screenScans.ts";

const OFFLINE_VIDEO = "offline-start.webm";

// Loads once online so the service worker installs and takes control, then reloads with
// the network cut. The context records video: the "recording of an offline start".
export async function offlineStart(browser: Browser, url: string) {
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
