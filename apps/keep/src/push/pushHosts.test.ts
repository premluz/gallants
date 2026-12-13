// TASK-079: a web push endpoint must be on a listed push service (RISK-06).
import { expect, test } from "vitest";
import { BadRegistration } from "./devices.ts";
import {
  checkPushHost,
  DEFAULT_PUSH_HOSTS,
  PUSH_HOSTS_SETTING,
  pushHostsFrom,
} from "./pushHosts.ts";

const check = (endpoint: string) => () =>
  checkPushHost(endpoint, DEFAULT_PUSH_HOSTS);

test("the four vendors' endpoints pass", () => {
  for (const endpoint of [
    "https://updates.push.services.mozilla.com/wpush/v2/invented",
    "https://fcm.googleapis.com/fcm/send/invented",
    "https://web.push.apple.com/invented",
    "https://wns2-par02p.notify.windows.com/w/?token=invented",
  ]) {
    expect(check(endpoint)).not.toThrow();
  }
});

test("an inside address, a look-alike and a bare suffix are refused", () => {
  for (const endpoint of [
    "https://169.254.169.254/latest/meta-data",
    "https://localhost/push",
    "https://db.internal:5432/",
    "https://fcm.googleapis.com.example.invalid/fcm/send/x",
    "https://evilpush.apple.com/x",
    "https://push.apple.com/x",
    "https://user@notify.windows.com/x",
  ]) {
    expect(check(endpoint)).toThrow(BadRegistration);
  }
});

test("the setting replaces the list, and a malformed host stops the Keep", () => {
  expect(pushHostsFrom({})).toBe(DEFAULT_PUSH_HOSTS);
  expect(pushHostsFrom({ [PUSH_HOSTS_SETTING]: " " })).toBe(DEFAULT_PUSH_HOSTS);
  const own = {
    [PUSH_HOSTS_SETTING]: "Push.Example.Invalid, *.example.invalid",
  };
  expect(pushHostsFrom(own)).toEqual([
    "push.example.invalid",
    "*.example.invalid",
  ]);
  const bad = { [PUSH_HOSTS_SETTING]: "https://push.example.invalid/" };
  expect(() => pushHostsFrom(bad)).toThrow(PUSH_HOSTS_SETTING);
});
