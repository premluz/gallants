/**
 * Firefox asks the user before granting persistence; an unanswered prompt is a
 * finding, not a failure, so the request gets a deadline.
 */
const PERSIST_ANSWER_MS = 15_000;

/** `persist()` exists only on the page, not in workers, so it is asked there. */
export async function requestPersistence(): Promise<string> {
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
