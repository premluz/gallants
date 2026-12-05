import { once } from "node:events";
import { Server as HttpServer } from "node:http";
import type { Server } from "node:net";
import { HttpTransport, LocalStore } from "@gallants/store";
import { openMemoryDriver } from "@gallants/store/wasm";
import { afterEach, describe, expect, test } from "vitest";
import { Keep } from "./keep.ts";
import { openNodeDriver } from "./node-driver.ts";
import { createKeepServer } from "./server.ts";
import { startCuttingProxy } from "./testing/cutting-proxy.ts";
import { allIds, syncUntilSettled } from "./testing/harness.ts";
import {
  CIRCLE,
  ROOT,
  report,
  reviewByBran,
  steward,
  warden,
  wardenRevoked,
} from "./testing/scenario.ts";

const LOOPBACK = "127.0.0.1";
const open: Server[] = [];

async function listen(server: Server): Promise<number> {
  server.listen(0, LOOPBACK);
  await once(server, "listening");
  open.push(server);
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("server is not listening on a TCP port");
  }
  return address.port;
}

afterEach(async () => {
  for (const server of open.splice(0)) {
    server.close();
    if (server instanceof HttpServer) server.closeAllConnections();
  }
});

async function fixture(cut: { seed: number; cutRate: number } | null) {
  const keep = new Keep(openNodeDriver(":memory:"), ROOT.publicKey);
  const log: string[] = [];
  const keepPort = await listen(
    createKeepServer(keep, (line) => log.push(line)),
  );
  const proxy =
    cut === null
      ? null
      : startCuttingProxy({ host: LOOPBACK, port: keepPort }, cut);
  const port = proxy === null ? keepPort : await listen(proxy.server);
  const clock = { now: 0 };
  const device = new LocalStore(
    await openMemoryDriver(),
    ROOT.publicKey,
    () => clock.now,
  );
  const transport = new HttpTransport(`http://${LOOPBACK}:${port}`);
  return { keep, log, proxy, clock, device, transport };
}

describe("the Keep over HTTP", () => {
  test("TEST-008 over a TCP proxy that cuts connections mid-stream", async () => {
    const { keep, proxy, clock, device, transport } = await fixture({
      seed: 8,
      cutRate: 0.3,
    });
    keep.push(
      Array.from({ length: 600 }, (_, i) => report(`http-other-${i}`, i + 1)),
    );
    const mine = Array.from({ length: 150 }, (_, i) =>
      report(`http-mine-${i}`, i + 1),
    );
    for (const event of mine) device.record(event);

    await syncUntilSettled(device, transport, clock);
    expect(proxy?.cuts.toKeep).toBeGreaterThan(0);
    expect(proxy?.cuts.toClient).toBeGreaterThan(0);
    const keepIds = allIds(keep, CIRCLE);
    expect(new Set(keepIds).size).toBe(750);
    expect(keepIds.length).toBe(750);
    expect(device.countEvents(CIRCLE)).toBe(750);
  });

  test("TEST-009 over HTTP: the rejection reason reaches the device", async () => {
    const { keep, clock, device, transport } = await fixture(null);
    const request = report("http-review", 3);
    keep.push([steward, warden, request]);
    await syncUntilSettled(device, transport, clock);
    keep.push([wardenRevoked]);
    const review = reviewByBran(request, 5);
    device.record(review);
    await syncUntilSettled(device, transport, clock);
    expect(device.status().rejected).toMatchObject([
      { id: review.id, reason: "unauthorized" },
    ]);
  });

  test("bad requests get an error status and are logged, not ignored", async () => {
    const { log, transport } = await fixture(null);
    await expect(transport.pull(CIRCLE, "not-a-cursor")).rejects.toThrow(/400/);
    const response = await fetch(`${transport.keep}/push`, {
      method: "POST",
      body: "{",
    });
    expect(response.status).toBe(400);
    expect(log).toHaveLength(2);
  });
});
