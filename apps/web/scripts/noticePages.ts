// The notifications tab as the TEST-024 run drives it (ADR-029): open it, read what it
// lists, set a preference, and turn push on with the browser's push service stood in
// for, since a headless browser has none; the Keep's sender captures the wakes.
import type { NotificationType } from "@gallants/protocol";
import type { Page } from "playwright";
import { NOTICE_COPY } from "../src/notices/noticeCopy.ts";
import type { Setting } from "../src/notices/noticePrefs.ts";

const copy = NOTICE_COPY;
const TAB = new RegExp(`^${copy.tab}`);
const WAIT_MS = 30_000;
const POLL_MS = 500;

export const tab = (page: Page) => page.getByRole("tab", { name: TAB });
const list = (page: Page) => page.getByRole("list", { name: copy.heading });

export async function openNotifications(page: Page): Promise<void> {
  await tab(page).click();
  await page
    .getByRole("heading", { level: 2, name: copy.heading, exact: true })
    .waitFor();
  // The heading shows while the store still loads; the Sync button only once it is ready.
  await page.getByRole("button", { name: copy.sync, exact: true }).waitFor();
}

/** How many entries of each type the list shows. */
export async function counted(
  page: Page,
  types: readonly NotificationType[],
): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const type of types) {
    counts[type] = await list(page)
      .getByText(copy.text[type], { exact: true })
      .count();
  }
  return counts;
}

/** Checks for new until the type is listed `times`; the tab also syncs when opened. */
export async function syncUntilListed(
  page: Page,
  type: NotificationType,
  times = 1,
) {
  const entry = list(page)
    .getByText(copy.text[type], { exact: true })
    .nth(times - 1);
  const until = Date.now() + WAIT_MS;
  while (Date.now() < until) {
    await page.getByRole("button", { name: copy.sync, exact: true }).click();
    try {
      await entry.waitFor({ timeout: POLL_MS * 4 });
      return;
    } catch (error) {
      if (!(error instanceof Error && error.name === "TimeoutError"))
        throw error;
    }
  }
  throw new Error(`notifications: "${copy.text[type]}" was never listed`);
}

export async function markAllRead(page: Page): Promise<void> {
  await page.getByRole("button", { name: copy.markRead, exact: true }).click();
  await page
    .getByRole("button", { name: copy.markRead, exact: true })
    .waitFor({ state: "detached" });
}

export async function setType(
  page: Page,
  type: NotificationType,
  setting: Setting,
) {
  const group = page.getByRole("radiogroup", {
    name: copy.text[type],
    exact: true,
  });
  await group
    .getByRole("radio", { name: copy.prefs.settings[setting], exact: true })
    .click();
}

export async function toggle(page: Page, label: string, checked: boolean) {
  await page.getByRole("switch", { name: label, exact: true }).click();
  await page
    .getByRole("switch", { name: label, exact: true, checked })
    .waitFor();
}

/** A subscription with invented keys, where a real browser would ask its push service. */
export async function standInPushService(page: Page): Promise<void> {
  await page.context().grantPermissions(["notifications"]);
  await page.evaluate(() => {
    const bytes = (length: number) => new Uint8Array(length).fill(7).buffer;
    const subscription = {
      endpoint: "https://push.example.invalid/evidence-device",
      getKey: (name: string) => bytes(name === "p256dh" ? 65 : 16),
      unsubscribe: async () => true,
    };
    Object.defineProperty(PushManager.prototype, "subscribe", {
      value: async () => subscription,
    });
    Object.defineProperty(PushManager.prototype, "getSubscription", {
      value: async () => subscription,
    });
  });
}

/** What the page's IndexedDB holds for the service worker to read. */
export async function storedQuietHours(page: Page): Promise<unknown> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const opening = indexedDB.open("gallants-notices");
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const get = opening.result
            .transaction("prefs")
            .objectStore("prefs")
            .get("prefs");
          get.onerror = () => reject(get.error);
          get.onsuccess = () => {
            const held: unknown = get.result;
            opening.result.close();
            resolve(
              typeof held === "object" && held !== null && "quietHours" in held
                ? held.quietHours
                : null,
            );
          };
        };
      }),
  );
}

export async function waitFor<T>(
  what: string,
  read: () => Promise<T | null>,
): Promise<T> {
  const until = Date.now() + WAIT_MS * 2;
  while (Date.now() < until) {
    const found = await read();
    if (found !== null) return found;
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  throw new Error(`notifications: ${what} never happened`);
}
