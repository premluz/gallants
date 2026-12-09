import { check, parseChecked } from "@gallants/protocol";
import { openMemoryDriver } from "@gallants/store/wasm";
import { afterEach, describe, expect, test } from "vitest";
import { Keep } from "../keep.ts";
import { sqliteStorage } from "../storage/sqlite-storage.ts";
import { found } from "../testing/harness.ts";
import { ROOT, report, steward, warden } from "../testing/scenario.ts";
import { VerifierPool } from "./verify-pool.ts";

const pools: VerifierPool[] = [];
afterEach(async () => {
  for (const pool of pools.splice(0)) await pool.close();
});

function pool(size: number): VerifierPool {
  const created = new VerifierPool(size, (error) => {
    throw error;
  });
  pools.push(created);
  return created;
}

/** Valid events, events altered after signing, and things that are not events. */
function mixed(count: number): unknown[] {
  return Array.from({ length: count }, (_, n) => {
    const event = report(`pool-${n}`, n + 1);
    if (n % 3 === 1) {
      const altered = structuredClone(event);
      altered.header.lamport += 1;
      return altered;
    }
    return n % 7 === 6 ? `not an event ${n}` : event;
  });
}

describe("TASK-025: verification on worker threads", () => {
  test("workers give the same verdicts as the main thread", async () => {
    const inputs = mixed(120);
    const verdicts = await pool(3).check(inputs);
    expect(verdicts).toEqual(inputs.map(check));
    expect(verdicts.filter((v) => v.kind === "valid").length).toBeGreaterThan(
      0,
    );
    expect(
      verdicts.filter((v) => v.kind === "rejected").length,
    ).toBeGreaterThan(0);
  });

  test("a Keep on the pool accepts valid events and refuses altered ones", async () => {
    const keep = await Keep.open(
      sqliteStorage(await openMemoryDriver()),
      ROOT.publicKey,
      pool(2),
    );
    await found(keep);
    const valid = report("pool-keep", 1);
    const altered = structuredClone(report("pool-keep-2", 2));
    altered.header.lamport += 1;
    const outcomes = await keep.push([steward, warden, valid, altered]);
    expect(outcomes.map((o) => o.status)).toEqual([
      "accepted",
      "accepted",
      "accepted",
      "rejected",
    ]);
  });

  test("an answer that is not a verdict is refused", () => {
    expect(() => parseChecked({ kind: "maybe" })).toThrow(/unknown verdict/);
    expect(() => parseChecked(null)).toThrow(/verdict/);
  });
});
