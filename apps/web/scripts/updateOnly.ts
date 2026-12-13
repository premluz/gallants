// The update flow of TASK-075 on its own, against a fresh local Keep. Prints the
// flow's report; throws (non-zero exit) on any problem. Run `pnpm run build` first.
import { DEFAULT_INTAKE, startLocalKeep } from "@gallants/keep/testing";
import { chromium } from "playwright";
import { ORDER_ROOT_KEY } from "./devOrder.ts";
import { orderSeed } from "./orderSeed.ts";
import { updateEvidence, updateProblems } from "./updateFlows.ts";

const keep = await startLocalKeep(
  ORDER_ROOT_KEY,
  orderSeed(),
  DEFAULT_INTAKE,
  true,
);
const browser = await chromium.launch();
try {
  const run = await updateEvidence(browser, keep.url);
  console.log(JSON.stringify(run, null, 2));
  const problems = updateProblems(run);
  if (problems.length > 0) {
    throw new Error(`the update flow failed: ${problems.join(", ")}`);
  }
} finally {
  await browser.close();
  keep.close();
}
