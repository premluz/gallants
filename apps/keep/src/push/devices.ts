// A device's push registration (ADR-029, decisions 5 and 10): who it wakes, how, and
// for which notification types. Checked on `PUT /push` and again when read back.
import { isNotificationType, type NotificationType } from "@gallants/protocol";

export const PUSH_PLATFORMS = ["web", "fcm", "apns"] as const;
export type PushPlatform = (typeof PUSH_PLATFORMS)[number];

/** Web push's subscription keys (RFC 8291), URL-safe base64 as the browser gives them. */
export type WebKeys = { p256dh: string; auth: string };

export type Registration = {
  /** Random, chosen by the device; the same id for each persona it registers. */
  device: string;
  platform: PushPlatform;
  /** The web push endpoint, or the FCM or APNs token. */
  endpoint: string;
  /** Present exactly when the platform is `web`. */
  keys: WebKeys | null;
  types: NotificationType[];
};

export type PushDevice = Registration & { persona: string };

export const DEVICE_LIMITS = {
  idChars: 64,
  endpointChars: 2048,
  keyChars: 256,
};

export const DEVICE_ID = /^[A-Za-z0-9_-]+$/;
const BASE64URL = /^[A-Za-z0-9_-]+=*$/;

/** Why a registration is refused, for the 400 the device gets. */
export class BadRegistration extends Error {}

function record(value: unknown, what: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new BadRegistration(`${what} must be an object`);
  }
  return Object.fromEntries(Object.entries(value));
}

function bounded(value: unknown, what: string, max: number, shape: RegExp) {
  const fits = typeof value === "string" && value.length <= max;
  if (!fits || !shape.test(value)) {
    throw new BadRegistration(`${what} is missing or malformed`);
  }
  return value;
}

function platformOf(value: unknown): PushPlatform {
  const found = PUSH_PLATFORMS.find((platform) => platform === value);
  if (found === undefined) {
    throw new BadRegistration(
      `platform must be one of ${PUSH_PLATFORMS.join(", ")}`,
    );
  }
  return found;
}

function endpointOf(value: unknown, platform: PushPlatform): string {
  const max = DEVICE_LIMITS.endpointChars;
  if (platform !== "web") return bounded(value, "token", max, DEVICE_ID);
  const url = bounded(value, "endpoint", max, /^https:\/\//);
  if (!URL.canParse(url)) throw new BadRegistration("endpoint is not a URL");
  return url;
}

function keysOf(value: unknown, platform: PushPlatform): WebKeys | null {
  if (platform !== "web") {
    if (value !== undefined && value !== null) {
      throw new BadRegistration("only web push carries keys");
    }
    return null;
  }
  const keys = record(value, "keys");
  const max = DEVICE_LIMITS.keyChars;
  return {
    p256dh: bounded(keys.p256dh, "keys.p256dh", max, BASE64URL),
    auth: bounded(keys.auth, "keys.auth", max, BASE64URL),
  };
}

function typesOf(value: unknown): NotificationType[] {
  if (!Array.isArray(value)) throw new BadRegistration("types must be a list");
  const types = value.filter(isNotificationType);
  if (types.length !== value.length) {
    throw new BadRegistration("types holds an unknown notification type");
  }
  return [...new Set(types)];
}

export function parseRegistration(value: unknown): Registration {
  const body = record(value, "a push registration");
  const platform = platformOf(body.platform);
  const max = DEVICE_LIMITS.idChars;
  return {
    device: bounded(body.device, "device", max, DEVICE_ID),
    platform,
    endpoint: endpointOf(body.endpoint, platform),
    keys: keysOf(body.keys, platform),
    types: typesOf(body.types),
  };
}
