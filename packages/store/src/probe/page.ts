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

/**
 * Firefox asks the user before granting persistence; an unanswered prompt is a
 * finding, not a failure, so the request gets a deadline.
 */
const PERSIST_ANSWER_MS = 15_000;

/** `persist()` exists only on the page, not in workers, so it is asked here. */
async function requestPersistence(): Promise<string> {
  const deadline = new Promise<string>((resolve) => {
    setTimeout(
      resolve,
      PERSIST_ANSWER_MS,
      `no answer in ${PERSIST_ANSWER_MS} ms`,
    );
  });
  const answer = navigator.storage
    .persist()
    .then((granted) => (granted ? "granted" : "denied"));
  return Promise.race([answer, deadline]);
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
