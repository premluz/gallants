// TEST-025's account deletion on its own, against a fresh local Keep. Prints the
// flow's report; throws (non-zero exit) on any problem. Run `pnpm run build` first.
import { siteHeaders } from "@gallants/keep/site-headers";
import { DEFAULT_INTAKE, startLocalKeep } from "@gallants/keep/testing";
import { chromium } from "playwright";
import { preview } from "vite";
import { KEEP_PATH } from "../src/order.ts";
import { ORDER_ROOT_KEY } from "./devOrder.ts";
import { erasureProblems } from "./erasureChecks.ts";
import { erasureEvidence } from "./erasureFlows.ts";
import { orderSeed } from "./orderSeed.ts";
import { VIEWPORT, WCAG_TAGS } from "./screenScans.ts";

const APP_ROOT = decodeURIComponent(new URL("..", import.meta.url).pathname);
const PORT = 4173;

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
const browser = await chromium.launch();
try {
  const url = server.resolvedUrls?.local[0];
  if (url === undefined) throw new Error("vite preview reported no local URL");
  const flow = { viewport: VIEWPORT, tags: WCAG_TAGS };
  const run = await erasureEvidence(browser, url, keep, flow);
  console.log(JSON.stringify(run, null, 2));
  const problems = erasureProblems(run);
  if (problems.length > 0) {
    throw new Error(
      `TEST-025 account deletion failed: ${problems.join(", ")}, Keep log: ${JSON.stringify(keep.log)}`,
    );
  }
} finally {
  await browser.close();
  await server.close();
  keep.close();
}
