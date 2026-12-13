import { once } from "node:events";
import type { Hex, SignedEvent } from "@gallants/protocol";
import { DEFAULT_INTAKE, type IntakeConfig } from "../intake/intake.ts";
import { Keep } from "../keep.ts";
import { openNodeDriver } from "../node-driver.ts";
import type { PushDevice } from "../push/devices.ts";
import type { Herald } from "../push/herald.ts";
import { createKeepServer } from "../server.ts";
import type { KeepStorage } from "../storage/keep-storage.ts";
import { sqliteStorage } from "../storage/sqlite-storage.ts";
import { type Captured, CapturingSender } from "./capturing-sender.ts";
import { TEST_PUSH_HOSTS } from "./pushDevices.ts";

const LOOPBACK = "127.0.0.1";

export interface LocalKeep {
  url: string;
  /** What the Keep logged: one line per request it answered with an error. */
  log: readonly string[];
  /** Web push with a capturing sender, when asked for (ADR-029). */
  push: LocalPush | null;
  /** Every event the Keep holds, as filed: what a dump of its database would show. */
  filed(): Promise<string[]>;
  close(): void;
}

/** What the Keep woke devices with, its registrations, and its clock on demand. */
export type LocalPush = {
  sent: readonly Captured[];
  devices(): Promise<PushDevice[]>;
  tick(): Promise<void>;
};

/**
 * An in-memory Keep on a free loopback port, for tests and evidence runs of clients
 * that live outside this package. Nothing is kept after `close`.
 */
export async function startLocalKeep(
  root: Hex,
  seed: readonly SignedEvent[] = [],
  intake: IntakeConfig = DEFAULT_INTAKE,
  withPush = false,
): Promise<LocalKeep> {
  const storage = sqliteStorage(openNodeDriver(":memory:"));
  const keep = await Keep.open(storage, root);
  // What the Keep already holds when the first client arrives, such as the Order's
  // skill list. A seed the Keep does not accept is a broken test, not a detail.
  const refused = (await keep.push(seed)).filter(
    (outcome) => outcome.status !== "accepted",
  );
  if (refused.length > 0) {
    throw new Error(
      `the local Keep refused its seed: ${JSON.stringify(refused)}`,
    );
  }
  const log: string[] = [];
  const sender = new CapturingSender();
  const heralds: Herald[] = [];
  const server = createKeepServer(keep, {
    log: (line) => log.push(line),
    now: Date.now,
    intake,
    ...(withPush
      ? {
          senders: [sender],
          pushHosts: TEST_PUSH_HOSTS,
          onHerald: (h: Herald) => heralds.push(h),
        }
      : {}),
  });
  server.listen(0, LOOPBACK);
  await once(server, "listening");
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("the local Keep is not listening on a TCP port");
  }
  return {
    url: `http://${LOOPBACK}:${address.port}`,
    log,
    push: withPush ? localPush(keep, sender, heralds) : null,
    filed: () => filedIn(storage),
    close: () => {
      server.close();
      server.closeAllConnections();
    },
  };
}

async function filedIn(storage: KeepStorage): Promise<string[]> {
  const bodies: string[] = [];
  for (const { scope } of await storage.scopeTotals()) {
    const rows = await storage.page(scope, 0, Number.MAX_SAFE_INTEGER);
    bodies.push(...rows.map((row) => row.body));
  }
  return bodies;
}

function localPush(
  keep: Keep,
  sender: CapturingSender,
  heralds: readonly Herald[],
): LocalPush {
  const [herald] = heralds;
  if (herald === undefined) throw new Error("the local Keep started no herald");
  return {
    sent: sender.sent,
    devices: () => keep.wakes.devices(),
    tick: () => herald.tick(),
  };
}

export { DEFAULT_INTAKE, type IntakeConfig };
