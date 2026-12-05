import { expect, test } from "vitest";
import { runStorageProbe } from "./run-probe.ts";

// EXP-004's size: run by `pnpm run probe:store`, not on every check. Prints one JSON
// line per browser for the measurements recorded as facts.
const EVENTS = 50_000;
const PROBE_TIMEOUT_MS = 30 * 60_000;

test(
  "50,000 events stored and queried on OPFS",
  async () => {
    const result = await runStorageProbe({
      events: EVENTS,
      filename: "/probe-50k.sqlite3",
    });
    console.log(
      `STORAGE_PROBE ${navigator.userAgent} ${JSON.stringify(result)}`,
    );
    expect(result.reopenedCount).toBe(EVENTS);
  },
  PROBE_TIMEOUT_MS,
);
