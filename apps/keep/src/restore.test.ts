import { LocalStore } from "@gallants/store";
import { openMemoryDriver } from "@gallants/store/wasm";
import { describe, expect, test } from "vitest";
import { Keep } from "./keep.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import { FaultyTransport } from "./testing/faulty-transport.ts";
import { allIds, syncUntilSettled } from "./testing/harness.ts";
import { CIRCLE, ROOT, report, steward, warden } from "./testing/scenario.ts";

async function openKeep(): Promise<Keep> {
  return Keep.open(sqliteStorage(await openMemoryDriver()), ROOT.publicKey);
}

describe("TEST-010 in miniature: devices refill a restored Keep (REQ-058)", () => {
  test("after a lineage change the device re-pushes what the backup missed", async () => {
    const original = await openKeep();
    const clock = { now: 0 };
    const device = new LocalStore(
      await openMemoryDriver(),
      ROOT.publicKey,
      () => clock.now,
    );
    const toOriginal = new FaultyTransport(original, { seed: 1, cutRate: 0 });
    const backedUp = [steward, warden, report("restore-1", 1)];
    for (const event of backedUp) device.record(event);
    await syncUntilSettled(device, toOriginal, clock);
    expect((await device.sync(toOriginal, [CIRCLE])).replayed).toBe(0);

    // The backup: a new database with what the original held then, new lineage.
    const restored = await openKeep();
    await restored.push(backedUp);
    const gap = [report("restore-2", 2), report("restore-3", 3)];
    for (const event of gap) device.record(event);
    await syncUntilSettled(device, toOriginal, clock);
    expect(await allIds(restored, CIRCLE)).toHaveLength(3);

    // The original is lost; the restored Keep answers at the same address.
    const toRestored = new FaultyTransport(restored, { seed: 2, cutRate: 0 });
    const result = await device.sync(toRestored, [CIRCLE]);
    expect(result.failed).toBeNull();
    expect(result.replayed).toBe(5);
    expect((await allIds(restored, CIRCLE)).sort()).toEqual(
      (await allIds(original, CIRCLE)).sort(),
    );
    expect(device.countEvents(CIRCLE)).toBe(5);
    expect(device.status().waiting).toBe(0);
    expect((await device.sync(toRestored, [CIRCLE])).replayed).toBe(0);
  });
});
