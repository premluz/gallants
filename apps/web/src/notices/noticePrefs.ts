// What reaches this member, kept on the device only (ADR-029, decisions 9 and 10): per
// type and Circle on, off or quiet; daily quiet hours in local time; whether a Summons
// may break them; and this device's push registration. The page writes them; the
// service worker reads them to choose a quiet notification.
import {
  isNotificationType,
  NOTIFICATION_TYPES,
  type NotificationType,
} from "@gallants/protocol";
import { idbSettled } from "../platform/idb.ts";

export const SETTINGS = ["on", "quiet", "off"] as const;
export type Setting = (typeof SETTINGS)[number];

/** "HH:MM", local time; the window may run past midnight. */
export type QuietHours = { start: string; end: string };

export type NoticePrefs = {
  /** By Circle scope, then type; a type left out is on. */
  byCircle: Record<string, Partial<Record<NotificationType, Setting>>>;
  quietHours: QuietHours | null;
  summonsBreaksQuiet: boolean;
  /** Random, chosen once; null until push was first turned on. */
  device: string | null;
  isPushOn: boolean;
  /** Whether the Keep holds this device's registration, as last confirmed. */
  isRegistered: boolean;
};

export const DEFAULT_PREFS: NoticePrefs = {
  byCircle: {},
  quietHours: null,
  summonsBreaksQuiet: false,
  device: null,
  isPushOn: false,
  isRegistered: false,
};

const DB = {
  name: "gallants-notices",
  version: 1,
  store: "prefs",
  key: "prefs",
};
const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const MINUTES_PER_HOUR = 60;
const SUMMONS_TYPES: ReadonlySet<NotificationType> = new Set([
  "summons",
  "summons_expiring",
  "summons_confirmed",
]);

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isSetting = (v: unknown): v is Setting => SETTINGS.some((s) => s === v);

function parseCircle(
  value: unknown,
): Partial<Record<NotificationType, Setting>> {
  if (!isRecord(value))
    throw new Error("notice preferences: a Circle is malformed");
  const entries = Object.entries(value);
  const kept = entries.filter(
    ([t, s]) => isNotificationType(t) && isSetting(s),
  );
  if (kept.length !== entries.length) {
    throw new Error("notice preferences: a setting is malformed");
  }
  return Object.fromEntries(kept);
}

function parseQuiet(value: unknown): QuietHours | null {
  if (value === null) return null;
  const { start, end } = isRecord(value) ? value : {};
  if (typeof start !== "string" || typeof end !== "string") {
    throw new Error("notice preferences: quiet hours are malformed");
  }
  if (!CLOCK_TIME.test(start) || !CLOCK_TIME.test(end)) {
    throw new Error("notice preferences: quiet hours are not HH:MM");
  }
  return { start, end };
}

export function parsePrefs(value: unknown): NoticePrefs {
  if (!isRecord(value) || !isRecord(value.byCircle)) {
    throw new Error("notice preferences are malformed");
  }
  const { summonsBreaksQuiet, device, isPushOn, isRegistered } = value;
  const switches = [summonsBreaksQuiet, isPushOn, isRegistered];
  if (!switches.every((v) => typeof v === "boolean")) {
    throw new Error("notice preferences: a switch is malformed");
  }
  if (device !== null && typeof device !== "string") {
    throw new Error("notice preferences: the device id is malformed");
  }
  const byCircle = Object.entries(value.byCircle).map(
    ([scope, types]) => [scope, parseCircle(types)] as const,
  );
  return {
    byCircle: Object.fromEntries(byCircle),
    quietHours: parseQuiet(value.quietHours),
    summonsBreaksQuiet: summonsBreaksQuiet === true,
    device,
    isPushOn: isPushOn === true,
    isRegistered: isRegistered === true,
  };
}

export const settingFor = (
  prefs: NoticePrefs,
  scope: string,
  type: NotificationType,
): Setting => prefs.byCircle[scope]?.[type] ?? "on";

/** The types that may wake the device: those not off in every Circle it holds. */
export function wakeTypes(
  prefs: NoticePrefs,
  scopes: readonly string[],
): NotificationType[] {
  if (scopes.length === 0) return [...NOTIFICATION_TYPES];
  return NOTIFICATION_TYPES.filter((type) =>
    scopes.some((scope) => settingFor(prefs, scope, type) !== "off"),
  );
}

const minutesOf = (time: string) => {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return hours * MINUTES_PER_HOUR + minutes;
};

/** Whether `at` falls in the daily window, which may cross midnight. */
export function inQuietHours(quiet: QuietHours | null, at: Date): boolean {
  if (quiet === null) return false;
  const now = at.getHours() * MINUTES_PER_HOUR + at.getMinutes();
  const start = minutesOf(quiet.start);
  const end = minutesOf(quiet.end);
  return start <= end ? now >= start && now < end : now >= start || now < end;
}

/**
 * A wake arrives silently in quiet hours, unless it is a Summons the member let break
 * them, or when its type is quiet wherever it is not off. The wake names no Circle.
 */
export function isQuietWake(
  prefs: NoticePrefs,
  type: NotificationType,
  at: Date,
): boolean {
  const breaks = prefs.summonsBreaksQuiet && SUMMONS_TYPES.has(type);
  if (inQuietHours(prefs.quietHours, at) && !breaks) return true;
  const settings = Object.values(prefs.byCircle).map((c) => c[type] ?? "on");
  const live = settings.filter((setting) => setting !== "off");
  return live.length > 0 && live.every((setting) => setting === "quiet");
}

function openPrefs(idb: IDBFactory): Promise<IDBDatabase> {
  const request = idb.open(DB.name, DB.version);
  request.onupgradeneeded = () => {
    request.result.createObjectStore(DB.store);
  };
  return idbSettled(request, "opening notice preferences");
}

export async function readPrefs(idb: IDBFactory): Promise<NoticePrefs> {
  const db = await openPrefs(idb);
  try {
    const store = db.transaction(DB.store, "readonly").objectStore(DB.store);
    const held: unknown = await idbSettled(
      store.get(DB.key),
      "reading preferences",
    );
    return held === undefined ? DEFAULT_PREFS : parsePrefs(held);
  } finally {
    db.close();
  }
}

export async function writePrefs(
  idb: IDBFactory,
  prefs: NoticePrefs,
): Promise<void> {
  const db = await openPrefs(idb);
  try {
    const store = db.transaction(DB.store, "readwrite").objectStore(DB.store);
    await idbSettled(store.put(prefs, DB.key), "storing preferences");
  } finally {
    db.close();
  }
}

/** Where the preferences are kept: IndexedDB on the page, memory in tests. */
export type PrefsStore = {
  read(): Promise<NoticePrefs>;
  write(prefs: NoticePrefs): Promise<void>;
};

export const idbPrefs = (idb: IDBFactory): PrefsStore => ({
  read: () => readPrefs(idb),
  write: (prefs) => writePrefs(idb, prefs),
});
