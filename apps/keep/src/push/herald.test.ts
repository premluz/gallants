// TASK-070: the herald's timing (ADR-029, decisions 5 and 6): one wake per device per
// 30 seconds, the held wake chosen by urgency; clocked wakes once while they stay due.
import type { NotificationType } from "@gallants/protocol";
import { ALDA, CATO, entityId, ROOT } from "@gallants/protocol/testing";
import { openMemoryDriver } from "@gallants/store/wasm";
import { afterEach, expect, test, vi } from "vitest";
import type { Arrival } from "../arrivals.ts";
import { Keep } from "../keep.ts";
import { sqliteStorage } from "../storage/sqlite-storage.ts";
import { CapturingSender } from "../testing/capturing-sender.ts";
import { callOf, dispatchRoles } from "../testing/dispatchEvents.ts";
import { found } from "../testing/harness.ts";
import { webDevice } from "../testing/pushDevices.ts";
import { type Desk, HERALD, Herald } from "./herald.ts";
import type { Due } from "./wakeDesk.ts";

afterEach(() => {
  vi.useRealTimers();
});

const due = (device: string, type: NotificationType): Due => ({
  device: { ...webDevice(device, [type]), persona: ALDA.publicKey },
  type,
  key: `${type}:${device}`,
});

function stubDesk(dues: Due[]): Desk {
  return {
    forEvents: async () => dues,
    forClock: async () => [],
    devices: async () => [],
    unregister: async () => undefined,
  };
}

const typesSent = (sender: CapturingSender) =>
  sender.sent.map((wake) => `${wake.device}:${JSON.parse(wake.body).t}`);

test("wakes to one device are coalesced to one per window, the urgent kept", async () => {
  vi.useFakeTimers();
  const sender = new CapturingSender();
  const dues = [
    due("a", "quest_update"),
    due("a", "summons"),
    due("a", "membership"),
    due("b", "role"),
  ];
  const herald = new Herald({
    desk: stubDesk(dues),
    senders: [sender],
    now: Date.now,
    log: (line) => {
      throw new Error(line);
    },
    scopesFor: async () => [],
  });
  const listeners: ((arrival: Arrival) => void)[] = [];
  const stop = herald.start((given) => {
    listeners.push(given);
    return () => undefined;
  });
  for (const listener of listeners) {
    listener({ scope: "s", cursor: "1", events: [] });
  }
  // vi.waitFor would advance the fake clock; this only settles pending promises.
  await vi.advanceTimersByTimeAsync(0);
  expect(typesSent(sender)).toEqual(["a:quest_update", "b:role"]);
  await vi.advanceTimersByTimeAsync(HERALD.coalesceMs - 1);
  expect(sender.sent).toHaveLength(2);
  await vi.advanceTimersByTimeAsync(1);
  expect(typesSent(sender)).toEqual(["a:quest_update", "b:role", "a:summons"]);
  stop();
});

test("a waiting Call wakes its Marshal once while it stays due", async () => {
  const keep = await Keep.open(
    sqliteStorage(await openMemoryDriver()),
    ROOT.publicKey,
  );
  await found(keep);
  await keep.push([...dispatchRoles, ...callOf(entityId("clock-call"))]);
  await keep.wakes.register(
    CATO.publicKey,
    webDevice("cato", ["call_waiting"]),
  );
  await keep.wakes.register(
    ALDA.publicKey,
    webDevice("alda", ["call_waiting"]),
  );
  const sender = new CapturingSender();
  const logged: string[] = [];
  const clock = { now: 0 };
  const herald = new Herald({
    desk: keep.wakes,
    senders: [sender],
    now: () => clock.now,
    log: (line) => logged.push(line),
    scopesFor: (persona) => keep.scopesFor(persona),
  });
  await herald.tick();
  expect(sender.sent).toEqual([]);
  clock.now = Number.MAX_SAFE_INTEGER;
  await herald.tick();
  await herald.tick();
  expect(typesSent(sender)).toEqual(["cato:call_waiting"]);
  expect(logged).toEqual([]);
});
