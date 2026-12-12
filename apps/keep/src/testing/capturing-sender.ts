// A push sender for tests (ADR-029, decision 8): keeps each wake's exact body, so a
// test can show that a wake carries a type and a nonce and nothing else.
import type { PushDevice, PushPlatform } from "../push/devices.ts";
import type { Delivery, Sender, Wake } from "../push/senders.ts";

export type Captured = { device: string; persona: string; body: string };

export class CapturingSender implements Sender {
  readonly platform: PushPlatform;
  /** Invented: what a device would subscribe with. */
  readonly publicKey = "BInventedVapidPublicKey";
  readonly sent: Captured[] = [];
  /** Devices the platform answers as gone, as a push service does after unsubscribe. */
  readonly gone = new Set<string>();

  constructor(platform: PushPlatform = "web") {
    this.platform = platform;
  }

  async send(device: PushDevice, wake: Wake): Promise<Delivery> {
    const { persona } = device;
    this.sent.push({
      device: device.device,
      persona,
      body: JSON.stringify(wake),
    });
    return this.gone.has(device.device) ? "gone" : "sent";
  }
}
