import { check, type PooledVerifier } from "@gallants/protocol";
import { benchEvents } from "@gallants/protocol/bench";
import { afterEach, describe, expect, test } from "vitest";
import { browserVerifierPool } from "./browser-pool.ts";

const EVENTS = 600;
const WORKERS = 3;

const pools: PooledVerifier[] = [];
afterEach(async () => {
  for (const pool of pools.splice(0)) await pool.close();
});

/** Valid events, events altered after signing, and things that are not events. */
function mixed(): unknown[] {
  return benchEvents(EVENTS).map((event, n) => {
    if (n % 5 === 1) {
      const altered = structuredClone(event);
      altered.header.lamport += 1;
      return altered;
    }
    return n % 7 === 6 ? `not an event ${n}` : event;
  });
}

describe("TASK-026: verification on Web Workers", () => {
  test("workers give the same verdicts as the page, in order", async () => {
    const pool = browserVerifierPool(WORKERS, (error) => {
      throw error;
    });
    pools.push(pool);
    const inputs = mixed();
    const verdicts = await pool.check(inputs);
    expect(verdicts).toEqual(inputs.map(check));
    const kinds = new Set(verdicts.map((v) => v.kind));
    expect([...kinds].sort()).toEqual(["rejected", "valid"]);
  });

  test("input that cannot reach a worker fails that call only", async () => {
    const failures: Error[] = [];
    const pool = browserVerifierPool(1, (error) => failures.push(error));
    pools.push(pool);
    // A function cannot be cloned into a worker, so posting it throws.
    await expect(pool.check([() => null])).rejects.toThrow(
      "could not be sent to a verifier worker",
    );
    const [event] = benchEvents(1);
    expect(await pool.check([event])).toEqual([{ kind: "valid" }]);
    expect(failures).toEqual([]);
  });
});
