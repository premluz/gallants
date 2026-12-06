// EXP-001 evidence: serves the production build, then screenshots every screen in every
// appearance, scans each with axe for WCAG 2.2 AA, checks installability and starts the
// app with the network off. Prints a JSON report; throws (non-zero exit) on any failure.
// Run `pnpm run build` first.
import AxeBuilder from "@axe-core/playwright";
import { type Browser, chromium, type Page } from "playwright";
import { preview } from "vite";
import { offerOffline, registerOffline } from "./offlineFlows.ts";

const APP_ROOT = decodeURIComponent(new URL("..", import.meta.url).pathname);
const OUT_DIR = decodeURIComponent(
  new URL("../../../docs/evidence/exp-001/", import.meta.url).pathname,
);
const PORT = 4173;
const OFFLINE_VIDEO = "offline-start.webm";
const VIEWPORT = { width: 412, height: 915 };
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
// Each screen with the heading that shows it has finished loading.
const SCREENS = [
  { tab: "Chronicle", heading: "The Chronicle" },
  { tab: "Coat of arms", heading: "Join the Order" },
  { tab: "Calls for Aid", heading: "Open Calls for Aid" },
] as const;
type Screen = (typeof SCREENS)[number];
const APPEARANCES = [
  { id: "light", mode: "Light", isHighContrast: false },
  { id: "dark", mode: "Dark", isHighContrast: false },
  { id: "high-contrast-light", mode: "Light", isHighContrast: true },
  { id: "high-contrast-dark", mode: "Dark", isHighContrast: true },
] as const;
type Appearance = (typeof APPEARANCES)[number];

interface ScanResult {
  appearance: string;
  screen: string;
  screenshot: string;
  violations: { id: string; impact: string | null; nodes: number }[];
}

function slug(text: string): string {
  return text.toLowerCase().replaceAll(" ", "-");
}

async function applyAppearance(page: Page, appearance: Appearance) {
  await page.getByRole("radio", { name: appearance.mode, exact: true }).click();
  const contrast = page.getByRole("switch", {
    name: "High contrast",
    exact: true,
  });
  if ((await contrast.isChecked()) !== appearance.isHighContrast) {
    await contrast.click();
  }
}

async function scanScreen(
  page: Page,
  appearance: Appearance,
  { tab: screen, heading }: Screen,
): Promise<ScanResult> {
  await page.getByRole("tab", { name: screen, exact: true }).click();
  await page.getByRole("tab", { name: screen, selected: true }).waitFor();
  await page.getByRole("heading", { name: heading, exact: true }).waitFor();
  const screenshot = `${OUT_DIR}${appearance.id}-${slug(screen)}.png`;
  // Park the pointer and settle transitions so the tab indicator is captured at rest.
  await page.mouse.move(0, 0);
  await page.screenshot({
    path: screenshot,
    fullPage: true,
    animations: "disabled",
  });
  const axe = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return {
    appearance: appearance.id,
    screen,
    screenshot: screenshot.slice(OUT_DIR.length),
    violations: axe.violations.map((v) => ({
      id: v.id,
      impact: v.impact ?? null,
      nodes: v.nodes.length,
    })),
  };
}

async function scanAll(browser: Browser, url: string): Promise<ScanResult[]> {
  const results: ScanResult[] = [];
  for (const appearance of APPEARANCES) {
    // axe-core/playwright refuses pages made by browser.newPage().
    const context = await browser.newContext({ viewport: VIEWPORT });
    const page = await context.newPage();
    await page.goto(url);
    await applyAppearance(page, appearance);
    for (const screen of SCREENS) {
      results.push(await scanScreen(page, appearance, screen));
    }
    await context.close();
  }
  return results;
}

async function installabilityErrors(page: Page): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page);
  const { installabilityErrors } = await cdp.send(
    "Page.getInstallabilityErrors",
  );
  return installabilityErrors.map((e) => e.errorId);
}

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
  const registration = await registerOffline(page, WCAG_TAGS);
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
    video: OFFLINE_VIDEO,
  };
}

async function main() {
  const server = await preview({
    root: APP_ROOT,
    preview: { port: PORT, strictPort: true },
  });
  const url = server.resolvedUrls?.local[0];
  if (url === undefined) throw new Error("vite preview reported no local URL");
  const browser = await chromium.launch();
  try {
    const scans = await scanAll(browser, url);
    const offline = await offlineStart(browser, url);
    const report = {
      url,
      viewport: VIEWPORT,
      wcagTags: WCAG_TAGS,
      scans,
      offline,
    };
    console.log(JSON.stringify(report, null, 2));
    const failures = scans.filter((s) => s.violations.length > 0);
    if (
      failures.length > 0 ||
      offline.installErrors.length > 0 ||
      !offline.startedOffline ||
      offline.offer.offersAfterReload !== 1 ||
      offline.offer.violations.length > 0 ||
      !offline.registration.isPhraseComplete ||
      offline.registration.aliasAfterReload !== 1 ||
      offline.registration.violations.length > 0
    ) {
      throw new Error(
        `EXP-001 evidence failed: ${failures.length} scans with violations, install errors [${offline.installErrors.join(", ")}], started offline: ${offline.startedOffline}, offer: ${JSON.stringify(offline.offer)}, registration: ${JSON.stringify(offline.registration)}`,
      );
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

await main();
