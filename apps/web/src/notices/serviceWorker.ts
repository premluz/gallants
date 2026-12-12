/// <reference lib="webworker" />
// The service worker's push handler (ADR-029, decision 7), built on its own into
// push-sw.js, which the generated worker imports. It cannot open the store, so it shows
// the type's fixed text, quiet as the preferences say, and opening it opens the
// notifications tab, which syncs.
import { isNotificationType, type NotificationType } from "@gallants/protocol";
import { isQuietWake, readPrefs } from "./noticePrefs.ts";
import { PUSH_OPENS, PUSH_TEXT, PUSH_TITLE } from "./pushText.ts";

// This file runs only as a service worker; the page's `self` is a Window.
declare const self: ServiceWorkerGlobalScope;

/** A wake is `{t, n}` (decision 6); anything else is a broken Keep, told loudly. */
function typeOf(data: PushMessageData | null): NotificationType {
  const wake: unknown = data?.json();
  const type =
    typeof wake === "object" && wake !== null && "t" in wake ? wake.t : null;
  if (!isNotificationType(type)) {
    throw new Error(`push: a wake of an unknown type ${String(type)}`);
  }
  return type;
}

async function show(data: PushMessageData | null): Promise<void> {
  const type = typeOf(data);
  const prefs = await readPrefs(indexedDB);
  await self.registration.showNotification(PUSH_TITLE, {
    body: PUSH_TEXT[type],
    tag: type,
    silent: isQuietWake(prefs, type, new Date()),
  });
}

async function open(): Promise<void> {
  const windows = await self.clients.matchAll({ type: "window" });
  const [first] = windows;
  if (first === undefined) {
    await self.clients.openWindow(PUSH_OPENS);
    return;
  }
  await first.navigate(PUSH_OPENS);
  await first.focus();
}

self.addEventListener("push", (event) => event.waitUntil(show(event.data)));
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(open());
});
