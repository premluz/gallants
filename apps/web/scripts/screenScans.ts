// The screen-by-screen part of the EXP-001 evidence: every screen in every appearance is
// screenshot and scanned with axe for WCAG 2.2 AA.
import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page } from "playwright";

export const OUT_DIR = decodeURIComponent(
  new URL("../../../docs/evidence/exp-001/", import.meta.url).pathname,
);
export const VIEWPORT = { width: 412, height: 915 };
export const WCAG_TAGS = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22aa",
];
// Each screen with the heading that shows it has finished loading.
const SCREENS = [
  { tab: "Chronicle", heading: "The Chronicle" },
  { tab: "Coat of arms", heading: "Join the Order" },
  { tab: "Circles", heading: "Your Circles" },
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

export interface ScanResult {
  appearance: string;
  screen: string;
  screenshot: string;
  violations: { id: string; impact: string | null; nodes: number }[];
}

/** Chrome's own reasons the page cannot be installed; none when it can. */
export async function installabilityErrors(page: Page): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page);
  const { installabilityErrors } = await cdp.send(
    "Page.getInstallabilityErrors",
  );
  return installabilityErrors.map((e) => e.errorId);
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

export async function scanAll(
  browser: Browser,
  url: string,
): Promise<ScanResult[]> {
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
