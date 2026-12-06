import { requestPersistence } from "./persistence.ts";
import { runStorageProbe } from "./run-probe.ts";

/**
 * Runs the storage probe in a real browser that test runners cannot drive (Safari):
 * `?events=N`. The outcome lands in `data-probe` on the body; with `&report=1` it is
 * also posted to the serving script, which waits for it.
 */
const DEFAULT_EVENTS = 1_000;
const RESULT_PATH = "/__probe-result";

const query = new URLSearchParams(location.search);
const events = Number(query.get("events") ?? DEFAULT_EVENTS);

function finish(outcome: object): void {
  const text = JSON.stringify(outcome);
  document.body.dataset.probe = text;
  document.body.textContent = text;
  if (query.get("report") !== "1") return;
  fetch(RESULT_PATH, { method: "POST", body: text }).catch((error: unknown) => {
    console.error(`could not report the probe result: ${String(error)}`);
  });
}

async function main(): Promise<object> {
  const persistRequest = await requestPersistence();
  const result = await runStorageProbe({
    events,
    filename: `/probe-page-${events}.sqlite3`,
  });
  return { persistRequest, result };
}

main().then(
  (outcome) => finish({ ok: true, userAgent: navigator.userAgent, ...outcome }),
  (error: unknown) =>
    finish({ ok: false, userAgent: navigator.userAgent, error: String(error) }),
);
