import { runProperties } from "@gallants/protocol/properties";
import { requestPersistence } from "./persistence.ts";
import {
  matchingTiming,
  pooledVerify,
  protocolBench,
} from "./phone-measures.ts";
import { runStorageProbe } from "./run-probe.ts";

/**
 * Everything the r0 experiments still need from a phone, in one page (the phone runbook):
 * protocol timing on one core and on all of them, and the property tests TEST-001 to
 * TEST-003 (TASK-008, TASK-026), storage and persistence (TASK-009) and matching
 * timing (TASK-011). `?events=N` sets the storage probe's size. The result is shown
 * and posted to the serving script.
 */
const DEFAULT_EVENTS = 10_000;
const RESULT_PATH = "/__probe-result";

const query = new URLSearchParams(location.search);
const events = Number(query.get("events") ?? DEFAULT_EVENTS);
const log = document.getElementById("log");
const steps: Record<string, unknown> = {};

function show(line: string): void {
  if (log === null) throw new Error("the page has no log element");
  log.textContent = `${log.textContent ?? ""}${line}\n`;
}

async function step(name: string, work: () => Promise<unknown>): Promise<void> {
  show(`${name}: running`);
  try {
    steps[name] = { ok: true, result: await work() };
    show(`${name}: ${JSON.stringify(steps[name])}`);
  } catch (error) {
    steps[name] = { ok: false, error: String(error) };
    show(`${name}: FAILED ${String(error)}`);
  }
}

async function main(): Promise<void> {
  // Let the page paint before the long synchronous benchmark starts.
  await new Promise((resolve) => setTimeout(resolve, 0));
  await step("protocol", async () => protocolBench());
  await step("pooled", pooledVerify);
  await step("properties", async () => runProperties());
  await step("persistence", requestPersistence);
  await step("storage", () =>
    runStorageProbe({ events, filename: `/phone-${events}.sqlite3` }),
  );
  await step("matching", matchingTiming);
  const outcome = JSON.stringify({ userAgent: navigator.userAgent, steps });
  document.body.dataset.probe = outcome;
  const response = await fetch(RESULT_PATH, { method: "POST", body: outcome });
  show(
    response.ok
      ? "Sent to the computer. Done."
      : `Sending failed: ${response.status}`,
  );
}

main().catch((error: unknown) => show(`FAILED ${String(error)}`));
