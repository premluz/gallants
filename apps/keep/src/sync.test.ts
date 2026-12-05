import { parseEvent } from "@gallants/protocol";
import { BACKOFF, LocalStore } from "@gallants/store";
import { openMemoryDriver } from "@gallants/store/wasm";
import { describe, expect, test } from "vitest";
import { Keep } from "./keep.ts";
import { FaultyTransport } from "./testing/faulty-transport.ts";
import {
  CIRCLE,
  profile,
  ROOT,
  report,
  reviewByBran,
  SCOPES,
  steward,
  warden,
  wardenRevoked,
} from "./testing/scenario.ts";

const MAX_ROUNDS = 500;

async function fixture(options: { seed: number; cutRate: number }) {
  const keep = new Keep(await openMemoryDriver(), ROOT.publicKey);
  const transport = new FaultyTransport(keep, options);
  const driver = await openMemoryDriver();
  // A test clock, so backoff waits pass instantly and runs replay exactly.
  const clock = { now: 0 };
  const open = () => new LocalStore(driver, ROOT.publicKey, () => clock.now);
  return { keep, transport, clock, open, device: open() };
}

type Clock = { now: number };

/** Syncs until the outbox is empty and a full pull succeeded, as a device would. */
async function syncUntilSettled(
  device: LocalStore,
  transport: FaultyTransport,
  clock: Clock,
) {
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    clock.now += BACKOFF.maxMs;
    const result = await device.sync(transport, SCOPES);
    if (result.failed === null && device.status().waiting === 0) return round;
  }
  throw new Error(`still not settled after ${MAX_ROUNDS} rounds`);
}

/** Every event id the Keep holds in a scope, following the cursor to the end. */
function allIds(keep: Keep, scope: string): string[] {
  const ids: string[] = [];
  let cursor: string | null = null;
  for (;;) {
    const page = keep.pull(scope, cursor);
    for (const input of page.events) {
      const event = parseEvent(input);
      if (event === null) throw new Error("the Keep served a malformed event");
      ids.push(event.id);
    }
    if (!page.more) return ids;
    cursor = page.cursor;
  }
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
    expect(allIds(keep, CIRCLE).sort()).toEqual(
      [written[1]?.id, written[2]?.id].sort(),
    );
    expect(restarted.countEvents(CIRCLE)).toBe(2);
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
      keep.push(fromOthers);
      const mine = Array.from({ length: 250 }, (_, i) =>
        report(`mine-${seed}-${i}`, i + 1),
      );
      for (const event of mine) device.record(event);

      await syncUntilSettled(device, transport, clock);
      expect(transport.cuts.before).toBeGreaterThan(0);
      expect(transport.cuts.after).toBeGreaterThan(0);
      const keepIds = allIds(keep, CIRCLE);
      expect(new Set(keepIds).size).toBe(keepIds.length);
      expect(keepIds.length).toBe(fromOthers.length + mine.length);
      expect(device.countEvents(CIRCLE)).toBe(fromOthers.length + mine.length);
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
    keep.push([steward, warden, request]);
    await syncUntilSettled(device, transport, clock);
    // The revocation reaches the Keep while the device is not looking.
    keep.push([wardenRevoked]);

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
    expect(device.countEvents(CIRCLE)).toBe(4);
  });
});
