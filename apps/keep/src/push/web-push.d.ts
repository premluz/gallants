// web-push 4.0.0 ships no types, and @types/web-push describes 3.x. These are the
// calls the Keep makes, as its README and src/ give them (FACT-064).
declare module "web-push" {
  export type PushSubscription = {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  };
  export type VapidDetails = {
    subject: string;
    publicKey: string;
    privateKey: string;
  };
  export type SendOptions = {
    vapidDetails: VapidDetails;
    TTL: number;
    urgency: "very-low" | "low" | "normal" | "high";
    topic: string;
    timeout: number;
  };
  export type SendResult = {
    statusCode: number;
    headers: Record<string, string>;
    body: string;
  };
  export class WebPushError extends Error {
    readonly statusCode: number;
    readonly body: string;
    readonly endpoint: string;
  }
  export function sendNotification(
    subscription: PushSubscription,
    payload: string,
    options: SendOptions,
  ): Promise<SendResult>;
  export function generateVAPIDKeys(): {
    publicKey: string;
    privateKey: string;
  };
}
