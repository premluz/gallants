// TEST-024 on its own: the notifications flow of the evidence run against a fresh
// local Keep, for working on that flow without the twenty minutes around it. Prints
// the flow's report; throws (non-zero exit) on any problem. Run `pnpm run build` first.

import { siteHeaders } from "@gallants/keep/site-headers";
import { DEFAULT_INTAKE, startLocalKeep } from "@gallants/keep/testing";
import { preview } from "vite";
import { KEEP_PATH } from "../src/order.ts";
import { ORDER_ROOT_KEY } from "./devOrder.ts";
import { noticeProblems } from "./noticeChecks.ts";
import { noticeEvidence } from "./noticeFlows.ts";
import { orderSeed } from "./orderSeed.ts";
import { foundReportChapter } from "./reportHarness.ts";
import { VIEWPORT, WCAG_TAGS } from "./screenScans.ts";

const APP_ROOT = decodeURIComponent(new URL("..", import.meta.url).pathname);
const PORT = 4173;

async function main() {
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
  try {
    const url = server.resolvedUrls?.local[0];
    if (url === undefined)
      throw new Error("vite preview reported no local URL");
    if (keep.push === null) throw new Error("the local Keep has no push");
    const { warden, wardenInvite } = await foundReportChapter(keep.url);
    const at = { url, keep: keep.url, invite: wardenInvite, warden };
    const flow = { viewport: VIEWPORT, tags: WCAG_TAGS };
    const run = await noticeEvidence(at, flow, keep.push);
    console.log(JSON.stringify(run, null, 2));
    const problems = noticeProblems(run);
    if (problems.length > 0) {
      throw new Error(
        `TEST-024 failed: ${problems.join(", ")}, Keep log: ${JSON.stringify(keep.log)}`,
      );
    }
  } finally {
    await server.close();
    keep.close();
  }
}

await main();
