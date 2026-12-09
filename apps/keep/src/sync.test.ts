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
  founding,
  profile,
  ROOT,
  report,
  reviewByBran,
  roleHolders,
  SCOPES,
  steward,
  warden,
  wardenRevoked,
} from "./testing/scenario.ts";

async function fixture(options: { seed: number; cutRate: number }) {
  const keep = await Keep.open(
    sqliteStorage(await openMemoryDriver()),
    ROOT.publicKey,
  );
  await found(keep);
  const transport = new FaultyTransport(keep, {
    ...options,
    reader: DARA.publicKey,
  });
  const driver = await openMemoryDriver();
  const clock = { now: 0 };
  const open = () => new LocalStore(driver, ROOT.publicKey, () => clock.now);
  return { keep, transport, clock, open, device: open() };
}

describe("TEST-007: work offline, sync later", () => {
  test("offline writes show at once, survive a restart and arrive once", async () => {
    const { keep, transport, clock, open, device } = await fixture({
      seed: 7,
      cutRate: 0,
    });
    transport.online = false;
    const written = [
      profile(1, "Dara"),
      report("offline-1", 1),
      report("offline-2", 2),
    ];
    for (const event of written) device.record(event);
    expect(
      device.readModel(CIRCLE).reports[written[1]?.header.entity ?? ""]?.status,
    ).toBe("submitted");
    expect(written.every((event) => device.isPending(event.id))).toBe(true);
    expect((await device.sync(transport, SCOPES)).failed?.message).toContain(
      "offline",
    );
    expect(device.status().waiting).toBe(3);

    const restarted = open();
    expect(restarted.status().waiting).toBe(3);
    transport.online = true;
    await syncUntilSettled(restarted, transport, clock);
    expect(written.some((event) => restarted.isPending(event.id))).toBe(false);
    const inCircle = founding.filter((event) => event.header.scope === CIRCLE);
    expect((await allIds(keep, CIRCLE, DARA.publicKey)).sort()).toEqual(
      [written[1]?.id, written[2]?.id, ...inCircle.map((e) => e.id)].sort(),
    );
    expect(restarted.countEvents(CIRCLE)).toBe(2 + FOUNDING_IN_CIRCLE);
    expect(restarted.status().scopes.map((entry) => entry.scope)).toEqual(
      [...SCOPES].sort(),
    );
  });
});

describe("TEST-008: interrupted sync resumes", () => {
  test.each([1, 2, 3, 4, 5])(
    "random cuts never lose or duplicate (seed %i)",
    async (seed) => {
      const { keep, transport, clock, device } = await fixture({
        seed,
        cutRate: 0.4,
      });
      const fromOthers = Array.from({ length: 1_200 }, (_, i) =>
        report(`other-${i}`, i + 1),
      );
      await keep.push(fromOthers);
      const mine = Array.from({ length: 250 }, (_, i) =>
        report(`mine-${seed}-${i}`, i + 1),
      );
      for (const event of mine) device.record(event);

      await syncUntilSettled(device, transport, clock);
      expect(transport.cuts.before).toBeGreaterThan(0);
      expect(transport.cuts.after).toBeGreaterThan(0);
      const keepIds = await allIds(keep, CIRCLE, DARA.publicKey);
      const expected = fromOthers.length + mine.length + FOUNDING_IN_CIRCLE;
      expect(new Set(keepIds).size).toBe(keepIds.length);
      expect(keepIds.length).toBe(expected);
      expect(device.countEvents(CIRCLE)).toBe(expected);
    },
  );
});

describe("TEST-009: rejections are shown", () => {
  test("a revoked Warden's change is rolled back, explained and can be discarded", async () => {
    const { keep, transport, clock, device } = await fixture({
      seed: 9,
      cutRate: 0,
    });
    const request = report("needs-review", 3);
    await keep.push([...roleHolders, steward, warden, request]);
    await syncUntilSettled(device, transport, clock);
    // The revocation reaches the Keep while the device is not looking.
    await keep.push([wardenRevoked]);

    const review = reviewByBran(request, 5);
    device.record(review);
    expect(
      device.readModel(CIRCLE).reports[request.header.entity]?.status,
    ).not.toBe("submitted");
    await syncUntilSettled(device, transport, clock);

    const [rejection] = device.status().rejected;
    expect(rejection).toMatchObject({ id: review.id, reason: "unauthorized" });
    expect(
      device.readModel(CIRCLE).reports[request.header.entity]?.status,
    ).toBe("submitted");
    expect(device.readModel(CIRCLE).skipped[review.id]).toBeUndefined();
    device.discard(review.id);
    expect(device.status().rejected).toEqual([]);
    // The founding, the seeded events and the revocation; the discarded review is gone.
    expect(device.countEvents(CIRCLE)).toBe(
      FOUNDING_IN_CIRCLE + roleHolders.length + 4,
    );
  });
});
