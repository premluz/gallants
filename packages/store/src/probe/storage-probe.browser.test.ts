import { expect, test } from "vitest";
import { runStorageProbe } from "./run-probe.ts";

// A small run on every check proves the OPFS path; `pnpm run probe:store` runs 50,000.
const EVENTS = 1_000;

test("events stored on OPFS through the sync path survive a reopen", async () => {
  const result = await runStorageProbe({
    events: EVENTS,
    filename: "/probe-check.sqlite3",
  });
  expect(result.reopenedCount).toBe(EVENTS);
  expect(result.usageAfterBytes).toBeGreaterThan(result.usageBeforeBytes);
});
