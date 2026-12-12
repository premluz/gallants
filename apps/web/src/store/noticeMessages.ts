// The notifications' messages (ADR-029): the list this device derives for its personas,
// read marks, and the Keep's push routes, which the worker passes through.
import {
  type Hex,
  isHex256,
  isNotificationType,
  type KeyPair,
  type NotificationType,
  type NotificationUrgency,
} from "@gallants/protocol";
import { parseIdentity } from "./imageMessages.ts";
import { isRecord } from "./messages.ts";
import { fail, hex, list, num, orNull, str } from "./questMessages.ts";

export type NoticeItem = {
  key: string;
  type: NotificationType;
  urgency: NotificationUrgency;
  scope: string;
  entity: string;
  /** Null for a notification a clock raised. */
  event: string | null;
  at: number;
  read: boolean;
  /** Which of this device's personas it is for. */
  persona: Hex;
};

export type NoticesView = { items: NoticeItem[]; unread: number };

export type PushMethod = "GET" | "PUT" | "DELETE";

export type NoticeCall =
  | { kind: "notices"; personas: Hex[] }
  | { kind: "readNotices"; keys: string[] }
  | {
      kind: "pushDevice";
      keep: string;
      identity: KeyPair;
      method: PushMethod;
      path: string;
      body: Record<string, unknown> | null;
    };

const METHODS: readonly PushMethod[] = ["GET", "PUT", "DELETE"];
const PUSH_PATH = /^\/push(\/key|\?device=[A-Za-z0-9_-]+)?$/;

function pushCall(input: Record<string, unknown>): NoticeCall | null {
  const { keep, method, path, body } = input;
  const identity = parseIdentity(input.identity);
  const how = METHODS.find((m) => m === method);
  const fits = typeof path === "string" && PUSH_PATH.test(path);
  if (typeof keep !== "string" || identity === null || how === undefined) {
    return null;
  }
  if (!fits || (body !== null && !isRecord(body))) return null;
  const sent = body === null ? null : Object.fromEntries(Object.entries(body));
  return { kind: "pushDevice", keep, identity, method: how, path, body: sent };
}

export function parseNoticeCall(
  input: Record<string, unknown>,
): NoticeCall | null {
  const { kind, personas, keys } = input;
  if (kind === "notices" && Array.isArray(personas)) {
    return personas.every(isHex256) ? { kind, personas } : null;
  }
  if (kind === "readNotices" && Array.isArray(keys)) {
    const strings = keys.filter((key) => typeof key === "string");
    return strings.length === keys.length ? { kind, keys: strings } : null;
  }
  return kind === "pushDevice" ? pushCall(input) : null;
}

function parseItem(value: unknown): NoticeItem {
  if (!isRecord(value)) fail("notification");
  const { type, urgency, read } = value;
  if (!isNotificationType(type)) fail("notification type");
  if (urgency !== "high" && urgency !== "normal") fail("notification urgency");
  if (typeof read !== "boolean") fail("notification read mark");
  return {
    key: str(value.key, "notification key"),
    type,
    urgency,
    scope: str(value.scope, "notification scope"),
    entity: str(value.entity, "notification entity"),
    event: orNull(value.event, (v) => str(v, "notification event")),
    at: num(value.at, "notification time"),
    read,
    persona: hex(value.persona),
  };
}

export function parseNotices(value: unknown): NoticesView {
  if (!isRecord(value)) fail("notifications");
  return {
    items: list(value.items, "notifications").map(parseItem),
    unread: num(value.unread, "unread notifications"),
  };
}
