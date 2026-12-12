// The service worker's side of TEST-024 (ADR-029, decision 7): a wake the Keep sent is
// handed to the worker as the push service would, and the notification it shows is
// read back: the type's fixed text, quiet when the preferences say so.
import type { Page } from "playwright";
import { waitFor } from "./noticePages.ts";

export type Shown = { title: string; body: string; silent: boolean | null };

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

/** Delivers `body` as a push message and returns the notification shown for it. */
export async function deliverWake(
  page: Page,
  body: string,
  tag: string,
): Promise<Shown> {
  const { cdp, id, errors } = await registrationId(page);
  const origin = new URL(page.url()).origin;
  await cdp.send("ServiceWorker.deliverPushMessage", {
    origin,
    registrationId: id,
    data: body,
  });
  try {
    return await waitFor(`a notification for ${tag}`, async () => {
      // The worker's own failure says more than a notification that never came.
      if (errors.length > 0) {
        throw new Error(
          `push: the worker failed on ${tag}: ${errors.join("; ")}`,
        );
      }
      return page.evaluate(async (wanted) => {
        const registration = await navigator.serviceWorker.ready;
        const [shown] = await registration.getNotifications({ tag: wanted });
        if (shown === undefined) return null;
        shown.close();
        return { title: shown.title, body: shown.body, silent: shown.silent };
      }, tag);
    });
  } finally {
    await cdp.detach();
  }
}
