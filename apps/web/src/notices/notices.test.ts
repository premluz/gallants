// Notifications on the web (ADR-029, decisions 1, 5, 9 to 11): raised from what the
// device holds, read marks kept, a type set off hidden, and web push registering both
// personas, turned off again, and a choice made offline sent once online. All invented.
import type { NotificationType } from "@gallants/protocol";
import { CIRCLE } from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { member } from "../dispatch/testing/relay.ts";
import { DEFAULT_PREFS, type NoticePrefs } from "./noticePrefs.ts";
import { createNoticeService } from "./noticeService.ts";
import type { PushPort } from "./pushPort.ts";

type Call = { method: string; path: string; persona: string; types?: unknown };
const KEY = "BInventedVapidPublicKey";

async function setup(permission: NotificationPermission = "granted") {
  const device = await member("Alda", ["warden"]);
  const held = { prefs: DEFAULT_PREFS };
  const calls: Call[] = [];
  const net = { isOnline: true };
  const unsubscribed: string[] = [];
  const client = await device.shared.store();
  client.pushDevice = async (_keep, identity, how) => {
    if (!net.isOnline) throw new Error("the Keep cannot be reached");
    const types = how.body?.types;
    calls.push({ ...how, persona: identity.publicKey, types });
    return how.path === "/push/key" ? { web: KEY } : {};
  };
  const push: PushPort = {
    permit: async () => permission,
    subscribe: async (key) => ({
      endpoint: `https://push.example.invalid/${key}`,
      keys: { p256dh: "BInvented", auth: "invented" },
    }),
    unsubscribe: async () => void unsubscribed.push("sub"),
  };
  const prefs = {
    read: async () => held.prefs,
    write: async (next: NoticePrefs) => {
      held.prefs = next;
    },
  };
  const notices = createNoticeService({
    ...device.shared,
    keepUrl: "https://keep.example.invalid",
    prefs,
    push,
  });
  return { device, notices, held, calls, net, unsubscribed };
}

test("a role granted raises a notice once; read marks stay; off hides it", async () => {
  const { notices } = await setup();
  const view = await notices.view();
  const roles = view.items.filter((item) => item.type === "role");
  expect(roles).toHaveLength(1);
  expect(view.unread).toBeGreaterThan(0);
  await notices.markRead(view.items.map((item) => item.key));
  expect((await notices.view()).unread).toBe(0);
  const off = { [CIRCLE]: { role: "off" as const } };
  await notices.changePrefs((stored) => ({ ...stored, byCircle: off }));
  const hidden = await notices.view();
  expect(hidden.items.some((item) => item.type === "role")).toBe(false);
});

test("two changes made from one drawn screen both hold", async () => {
  const { notices, held } = await setup();
  // Neither waits for the other, as two quick taps on the screen do not.
  await Promise.all([
    notices.changePrefs((stored) => ({
      ...stored,
      byCircle: { ...stored.byCircle, [CIRCLE]: { role: "quiet" } },
    })),
    notices.changePrefs((stored) => ({ ...stored, summonsBreaksQuiet: true })),
  ]);
  expect(held.prefs.byCircle[CIRCLE]).toEqual({ role: "quiet" });
  expect(held.prefs.summonsBreaksQuiet).toBe(true);
});

test("push registers both personas with the types that may wake, then removes them", async () => {
  const { notices, held, calls, unsubscribed } = await setup();
  const off: Record<string, Partial<Record<NotificationType, "off">>> = {
    [CIRCLE]: { report_new: "off" },
  };
  await notices.changePrefs(() => ({ ...DEFAULT_PREFS, byCircle: off }));
  await notices.setPush(true);
  const puts = calls.filter((call) => call.method === "PUT");
  expect(new Set(puts.map((call) => call.persona)).size).toBe(2);
  expect(puts[0]?.types).not.toContain("report_new");
  expect(puts[0]?.types).toContain("summons");
  expect(held.prefs).toMatchObject({ isPushOn: true, isRegistered: true });
  await notices.setPush(false);
  const device = held.prefs.device;
  const deletes = calls.filter((call) => call.method === "DELETE");
  expect(deletes.map((call) => call.path)).toEqual([
    `/push?device=${device}`,
    `/push?device=${device}`,
  ]);
  expect(unsubscribed).toHaveLength(1);
  expect(held.prefs).toMatchObject({ isPushOn: false, isRegistered: false });
});

test("a refused permission registers nothing", async () => {
  const { notices, calls, held } = await setup("denied");
  await expect(notices.setPush(true)).rejects.toThrow("did not allow");
  expect(calls).toEqual([]);
  expect(held.prefs.isPushOn).toBe(false);
});

test("a choice made offline is kept and reaches the Keep once online", async () => {
  const { notices, calls, held, net } = await setup();
  net.isOnline = false;
  await expect(notices.setPush(true)).rejects.toThrow("cannot be reached");
  expect(held.prefs).toMatchObject({ isPushOn: true, isRegistered: false });
  net.isOnline = true;
  await notices.reconcile();
  expect(calls.filter((call) => call.method === "PUT")).toHaveLength(2);
  expect(held.prefs.isRegistered).toBe(true);
});
