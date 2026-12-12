// The service worker's side of TEST-024 (ADR-029, decision 7): a wake the Keep sent is
// handed to the worker as the push service would, and the notification it shows is
// read back: the type's fixed text, quiet when the preferences say so.
import type { Page } from "playwright";
import { waitFor } from "./noticePages.ts";

export type Shown = {
  title: string;
  body: string;
  silent: boolean | null;
  /** How often the wake was handed to the worker before its notification was listed. */
  deliveries: number;
};

const MAX_DELIVERIES = 4;
/** A listed notification appears within a poll or two; this is generous under load. */
const SHOWN_WITHIN_MS = 5_000;
const POLL_MS = 250;

async function registrationId(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const ids: string[] = [];
  const errors: string[] = [];
  cdp.on("ServiceWorker.workerRegistrationUpdated", ({ registrations }) => {
    for (const r of registrations) if (!r.isDeleted) ids.push(r.registrationId);
  });
  cdp.on("ServiceWorker.workerErrorReported", ({ errorMessage }) => {
    errors.push(errorMessage.errorMessage);
  });
  await cdp.send("ServiceWorker.enable");
  const id = await waitFor(
    "a service worker registration",
    async () => ids[0] ?? null,
  );
  return { cdp, id, errors };
}

/** The notification the worker holds under `tag`, closed once read; null if none. */
function shownFor(
  page: Page,
  tag: string,
): Promise<Omit<Shown, "deliveries"> | null> {
  return page.evaluate(async (wanted) => {
    const registration = await navigator.serviceWorker.ready;
    const [shown] = await registration.getNotifications({ tag: wanted });
    if (shown === undefined) return null;
    shown.close();
    return { title: shown.title, body: shown.body, silent: shown.silent };
  }, tag);
}

/**
 * Delivers `body` as a push message and returns the notification shown for it.
 * Headless Chromium now and then accepts a notification and never lists it: the
 * worker's `showNotification` resolves, no close or click follows, and it is gone
 * (PROG-104). The wake is then delivered again, and the report says how many
 * deliveries it took, so a run that needed more than one can be seen.
 */
export async function deliverWake(
  page: Page,
  body: string,
  tag: string,
): Promise<Shown> {
  const { cdp, id, errors } = await registrationId(page);
  const origin = new URL(page.url()).origin;
  try {
    for (let deliveries = 1; deliveries <= MAX_DELIVERIES; deliveries += 1) {
      await cdp.send("ServiceWorker.deliverPushMessage", {
        origin,
        registrationId: id,
        data: body,
      });
      const until = Date.now() + SHOWN_WITHIN_MS;
      while (Date.now() < until) {
        // The worker's own failure says more than a notification that never came.
        if (errors.length > 0) {
          throw new Error(
            `push: the worker failed on ${tag}: ${errors.join("; ")}`,
          );
        }
        const shown = await shownFor(page, tag);
        if (shown !== null) return { ...shown, deliveries };
        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
      }
    }
    throw new Error(
      `notifications: no notification for ${tag} after ${MAX_DELIVERIES} deliveries`,
    );
  } finally {
    await cdp.detach();
  }
}
