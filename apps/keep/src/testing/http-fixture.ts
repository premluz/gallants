import { once } from "node:events";
import { Server as HttpServer } from "node:http";
import type { Server } from "node:net";
import type { KeyPair } from "@gallants/protocol";
import { HttpTransport, LocalStore } from "@gallants/store";
import { openMemoryDriver } from "@gallants/store/wasm";
import { DEFAULT_INTAKE } from "../intake/intake.ts";
import { Keep } from "../keep.ts";
import { openNodeDriver } from "../node-driver.ts";
import type { RequestLimits } from "../requestLimits.ts";
import { createKeepServer } from "../server.ts";
import { sqliteStorage } from "../storage/sqlite-storage.ts";
import { startCuttingProxy } from "./cutting-proxy.ts";
import { found } from "./harness.ts";
import { TEST_BITS } from "./intake-scenario.ts";
import { ROOT } from "./scenario.ts";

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

/** Call from afterEach: stops every server and proxy the fixtures started. */
export function closeAll(): void {
  for (const server of open.splice(0)) {
    server.close();
    if (server instanceof HttpServer) server.closeAllConnections();
  }
}

/**
 * A Keep holding the founded test Circle on a loopback port, optionally behind a cutting proxy, and one device that
 * talks to it as `identity`. Device and Keep have separate test clocks. With
 * `behindProxy` the Keep reads the client address from X-Forwarded-For, as in the stack.
 */
export async function httpFixture(
  identity: KeyPair,
  cut: { seed: number; cutRate: number } | null,
  behindProxy: { limits: RequestLimits; fetcher: typeof fetch } | null = null,
) {
  const keep = await Keep.open(
    sqliteStorage(openNodeDriver(":memory:")),
    ROOT.publicKey,
  );
  await found(keep);
  const log: string[] = [];
  const keepClock = { now: 0 };
  const server = createKeepServer(keep, {
    log: (line) => log.push(line),
    now: () => keepClock.now,
    // Real work is random in length and can outlast a test's time limit under load;
    // the scenario scripts (test:postgres, test:container) work the real difficulty.
    intake: { ...DEFAULT_INTAKE, bits: TEST_BITS },
    ...(behindProxy === null
      ? {}
      : { limits: behindProxy.limits, trustProxy: true }),
  });
  const keepPort = await listen(server);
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
  const transport = new HttpTransport(
    `http://${LOOPBACK}:${port}`,
    identity,
    behindProxy?.fetcher,
  );
  return { keep, log, proxy, clock, keepClock, device, transport };
}
