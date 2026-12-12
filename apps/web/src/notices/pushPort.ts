// The browser's side of web push (ADR-029, decisions 5 and 7), behind a port so the
// service is tested without a push service. Null where the browser has none.
export type WebSubscription = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

export interface PushPort {
  /** Asks once; the browser remembers the answer. */
  permit(): Promise<NotificationPermission>;
  subscribe(applicationServerKey: string): Promise<WebSubscription>;
  unsubscribe(): Promise<void>;
}

function base64url(buffer: ArrayBuffer | null, what: string): string {
  if (buffer === null) throw new Error(`push: the subscription has no ${what}`);
  const text = String.fromCharCode(...new Uint8Array(buffer));
  return btoa(text)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

export function browserPush(): PushPort | null {
  const supported =
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;
  if (!supported) return null;
  const manager = async () => (await navigator.serviceWorker.ready).pushManager;
  return {
    permit: () => Notification.requestPermission(),
    async subscribe(applicationServerKey) {
      const subscription = await (await manager()).subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
      return {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: base64url(subscription.getKey("p256dh"), "p256dh key"),
          auth: base64url(subscription.getKey("auth"), "auth secret"),
        },
      };
    },
    async unsubscribe() {
      const held = await (await manager()).getSubscription();
      if (held !== null) await held.unsubscribe();
    },
  };
}
