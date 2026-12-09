import { DARA } from "@gallants/protocol/testing";
import { LocalStore } from "@gallants/store";
import { openMemoryDriver } from "@gallants/store/wasm";
import { describe, expect, test } from "vitest";
import { Keep } from "./keep.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import { FaultyTransport } from "./testing/faulty-transport.ts";
import { allIds, found, syncUntilSettled } from "./testing/harness.ts";
import {
  CIRCLE,
  FOUNDING_IN_CIRCLE,
  ROOT,
  report,
  roles,
} from "./testing/scenario.ts";

const reader = DARA.publicKey;

/** A backup holds the founding too: it was taken after the Circle was recognized. */
async function openKeep(): Promise<Keep> {
  const keep = await Keep.open(
    sqliteStorage(await openMemoryDriver()),
    ROOT.publicKey,
  );
  await found(keep);
  return keep;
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
    const toOriginal = new FaultyTransport(original, {
      seed: 1,
      cutRate: 0,
      reader,
    });
    const backedUp = [...roles, report("restore-1", 1)];
    for (const event of backedUp) device.record(event);
    await syncUntilSettled(device, toOriginal, clock);
    expect((await device.sync(toOriginal, [CIRCLE])).replayed).toBe(0);

    // The backup: a new database with what the original held then, new lineage.
    const restored = await openKeep();
    await restored.push(backedUp);
    const gap = [report("restore-2", 2), report("restore-3", 3)];
    for (const event of gap) device.record(event);
    await syncUntilSettled(device, toOriginal, clock);
    expect(await allIds(restored, CIRCLE, reader)).toHaveLength(
      roles.length + 1 + FOUNDING_IN_CIRCLE,
    );

    // The original is lost; the restored Keep answers at the same address.
    const toRestored = new FaultyTransport(restored, {
      seed: 2,
      cutRate: 0,
      reader,
    });
    const result = await device.sync(toRestored, [CIRCLE]);
    expect(result.failed).toBeNull();
    // The device re-pushes everything it holds, the founding it pulled included.
    expect(result.replayed).toBe(roles.length + 3 + FOUNDING_IN_CIRCLE);
    expect((await allIds(restored, CIRCLE, reader)).sort()).toEqual(
      (await allIds(original, CIRCLE, reader)).sort(),
    );
    expect(device.countEvents(CIRCLE)).toBe(
      roles.length + 3 + FOUNDING_IN_CIRCLE,
    );
    expect(device.status().waiting).toBe(0);
    expect((await device.sync(toRestored, [CIRCLE])).replayed).toBe(0);
  });
});
