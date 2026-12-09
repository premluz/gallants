import { once } from "node:events";
import { DARA, EDDA } from "@gallants/protocol/testing";
import { type LiveSync, startLiveSync } from "@gallants/store";
import { afterEach, describe, expect, test, vi } from "vitest";
import { WebSocket } from "ws";
import { syncUntilSettled } from "./testing/harness.ts";
import { closeAll, httpFixture } from "./testing/http-fixture.ts";
import {
  CIRCLE,
  FOUNDING_IN_CIRCLE,
  report,
  roles,
} from "./testing/scenario.ts";

/** A WASM sync on a loaded test machine can take over a second. */
const ANNOUNCE_WAIT_MS = 10_000;
const live: LiveSync[] = [];

afterEach(() => {
  for (const subscription of live.splice(0)) subscription.stop();
  closeAll();
});

/** The HTTP status a Keep answers a WebSocket upgrade with. */
async function upgradeStatus(url: string): Promise<number> {
  const socket = new WebSocket(url);
  const [, response] = await once(socket, "unexpected-response");
  if (
    typeof response !== "object" ||
    response === null ||
    !("statusCode" in response)
  ) {
    throw new Error("no HTTP response to the upgrade");
  }
  // The Keep closes the connection after refusing; drain the empty body.
  if ("resume" in response && typeof response.resume === "function") {
    response.resume();
  }
  return Number(response.statusCode);
}

function failOnError(error: Error): never {
  throw error;
}

describe("subscribe (SPEC-005)", () => {
  test("a push by another device reaches a subscribed device without polling", async () => {
    const { keep, device, transport } = await httpFixture(DARA, null);
    await keep.push([...roles, report("sub-seed", 1)]);
    await device.sync(transport, [CIRCLE]);
    expect(device.countEvents(CIRCLE)).toBe(
      FOUNDING_IN_CIRCLE + roles.length + 1,
    );
    live.push(
      await startLiveSync(device, transport, [CIRCLE], { failed: failOnError }),
    );
    await keep.push([report("sub-new-1", 2), report("sub-new-2", 3)]);
    await vi.waitFor(
      () =>
        expect(device.countEvents(CIRCLE)).toBe(
          FOUNDING_IN_CIRCLE + roles.length + 3,
        ),
      {
        timeout: ANNOUNCE_WAIT_MS,
      },
    );
  });

  test("an invalid session and a forbidden scope are refused at the upgrade", async () => {
    const { keep, transport } = await httpFixture(EDDA, null);
    await keep.push([...roles, report("sub-refuse", 1)]);
    const base = transport.keep.replace(/^http/, "ws");
    expect(
      await upgradeStatus(`${base}/subscribe?token=forged&scope=${CIRCLE}`),
    ).toBe(401);
    expect(await upgradeStatus(await transport.subscribeUrl([CIRCLE]))).toBe(
      403,
    );
  });

  test("TEST-008: a cut socket reports its close and a pull recovers everything", async () => {
    const { keep, device, transport, clock, proxy } = await httpFixture(DARA, {
      seed: 21,
      cutRate: 0.2,
    });
    await keep.push([...roles, report("sub-cut-seed", 1)]);
    // Syncs broken by the proxy are expected here; the final pull proves recovery.
    let failedSyncs = 0;
    const refusedHandshakes: string[] = [];
    let closes = 0;
    let lamport = 2;
    while (closes < 3) {
      const subscription = await startLiveSync(device, transport, [CIRCLE], {
        failed: () => {
          failedSyncs += 1;
        },
      }).catch((error: unknown) => {
        refusedHandshakes.push(String(error));
        return null;
      });
      if (subscription === null) continue;
      live.push(subscription);
      while (
        (await Promise.race([
          subscription.closed.then(() => "closed"),
          new Promise((resolve) => setTimeout(resolve, 20, "open")),
        ])) === "open"
      ) {
        await keep.push([report(`sub-cut-${lamport}`, lamport)]);
        lamport += 1;
      }
      closes += 1;
    }
    await syncUntilSettled(device, transport, clock);
    expect(device.countEvents(CIRCLE)).toBe(
      FOUNDING_IN_CIRCLE + roles.length + lamport - 1,
    );
    if (proxy === null)
      throw new Error("this scenario needs the cutting proxy");
    expect(proxy.cuts.toClient).toBeGreaterThan(0);
    console.log(
      `subscribe cuts ${JSON.stringify({ closes, failedSyncs, refused: refusedHandshakes.length, events: lamport + 1 })}`,
    );
  });
});
