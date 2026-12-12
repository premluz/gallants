/// <reference path="./web-push.d.ts" />
// The channels a wake leaves by (ADR-029, decisions 6 and 8). A wake carries a type and
// a random nonce, nothing else; each sender exists only if the host configured it.
import type { NotificationType, NotificationUrgency } from "@gallants/protocol";
import { sendNotification, type VapidDetails, WebPushError } from "web-push";
import type { PushDevice, PushPlatform } from "./devices.ts";

export type Wake = { t: NotificationType; n: string };

/** `gone` means the platform no longer knows the device: its registration goes. */
export type Delivery = "sent" | "gone";

export interface Sender {
  readonly platform: PushPlatform;
  /** What a device subscribes with: the VAPID public key for web push. */
  readonly publicKey: string;
  send(
    device: PushDevice,
    wake: Wake,
    urgency: NotificationUrgency,
  ): Promise<Delivery>;
}

export const WEB_PUSH = {
  /** A wake older than this is worth nothing: the app syncs on open anyway. */
  ttlSeconds: 24 * 60 * 60,
  timeoutMs: 10_000,
  /** Push services answer these for a subscription that has ended (RFC 8030). */
  goneStatuses: new Set([404, 410]),
};

const NONCE_BYTES = 16;
const HEX = 16;

/** 128 random bits, only so that each message differs; the Keep keeps no record. */
export function wakeOf(type: NotificationType): Wake {
  const bytes = crypto.getRandomValues(new Uint8Array(NONCE_BYTES));
  const n = Array.from(bytes, (b) => b.toString(HEX).padStart(2, "0")).join("");
  return { t: type, n };
}

/** Web push signed with the host's VAPID keys; it needs no account anywhere. */
export class WebPushSender implements Sender {
  readonly platform = "web";
  readonly publicKey: string;
  private readonly vapid: VapidDetails;

  constructor(vapid: VapidDetails) {
    this.vapid = vapid;
    this.publicKey = vapid.publicKey;
  }

  async send(device: PushDevice, wake: Wake, urgency: NotificationUrgency) {
    if (device.keys === null) {
      throw new Error(`web device ${device.device} has no subscription keys`);
    }
    const subscription = { endpoint: device.endpoint, keys: device.keys };
    try {
      await sendNotification(subscription, JSON.stringify(wake), {
        vapidDetails: this.vapid,
        TTL: WEB_PUSH.ttlSeconds,
        urgency,
        // Collapses undelivered wakes of one type into the newest (decision 6).
        topic: wake.t,
        timeout: WEB_PUSH.timeoutMs,
      });
      return "sent" as const;
    } catch (error) {
      if (error instanceof WebPushError) {
        if (WEB_PUSH.goneStatuses.has(error.statusCode)) return "gone" as const;
        throw new Error(
          `web push to device ${device.device} failed: ${error.statusCode} ${error.body}`,
        );
      }
      throw error;
    }
  }
}
