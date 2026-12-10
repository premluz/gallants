import { once } from "node:events";
import type { Hex, SignedEvent } from "@gallants/protocol";
import { DEFAULT_INTAKE, type IntakeConfig } from "../intake/intake.ts";
import { Keep } from "../keep.ts";
import { openNodeDriver } from "../node-driver.ts";
import { createKeepServer } from "../server.ts";
import { sqliteStorage } from "../storage/sqlite-storage.ts";

const LOOPBACK = "127.0.0.1";

export interface LocalKeep {
  url: string;
  /** What the Keep logged: one line per request it answered with an error. */
  log: readonly string[];
  close(): void;
}

/**
 * An in-memory Keep on a free loopback port, for tests and evidence runs of clients
 * that live outside this package. Nothing is kept after `close`.
 */
export async function startLocalKeep(
  root: Hex,
  seed: readonly SignedEvent[] = [],
  intake: IntakeConfig = DEFAULT_INTAKE,
): Promise<LocalKeep> {
  const keep = await Keep.open(sqliteStorage(openNodeDriver(":memory:")), root);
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
  const server = createKeepServer(keep, {
    log: (line) => log.push(line),
    now: Date.now,
    intake,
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
    close: () => {
      server.close();
      server.closeAllConnections();
    },
  };
}

export { DEFAULT_INTAKE, type IntakeConfig };
