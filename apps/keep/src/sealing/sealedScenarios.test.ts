// TASK-073: the Keep's own scenarios pass unchanged over sealed storage, so finding a
// reader by the key a Report or Summons names still works (ADR-031, ADR-035).
import { once } from "node:events";
import { EVENT } from "@gallants/protocol";
import { ROOT } from "@gallants/protocol/testing";
import { afterEach, expect, test } from "vitest";
import { DEFAULT_INTAKE } from "../intake/intake.ts";
import { Keep } from "../keep.ts";
import { openNodeDriver } from "../node-driver.ts";
import { createKeepServer } from "../server.ts";
import type { KeepStorage } from "../storage/keep-storage.ts";
import { sqliteStorage } from "../storage/sqlite-storage.ts";
import { TEST_BITS } from "../testing/intake-scenario.ts";
import { SCENARIOS } from "../testing/sync-scenarios.ts";
import { storageWith } from "./open.ts";
import { payloadKeysFrom } from "./payloadKeys.ts";
import { isRestricted, sealingKeyOf } from "./seal.ts";
import { everyBody } from "./sealedStorage.ts";

const LOOPBACK = "127.0.0.1";
const keys = payloadKeysFrom("33".repeat(32), "test");
const closers: (() => void)[] = [];
const ROUTING_KEYS: Readonly<Record<string, readonly string[]>> = {
  [EVENT.reportSubmitted]: ["reporter"],
  [EVENT.summonsSent]: ["gallant"],
};

afterEach(() => {
  for (const close of closers.splice(0)) close();
});

async function sealedEndpoint() {
  const raw = sqliteStorage(openNodeDriver(":memory:"));
  const keep = await Keep.open(
    await storageWith(raw, keys, () => undefined),
    ROOT.publicKey,
  );
  const server = createKeepServer(keep, {
    log: () => undefined,
    now: Date.now,
    intake: { ...DEFAULT_INTAKE, bits: TEST_BITS },
  });
  server.listen(0, LOOPBACK);
  await once(server, "listening");
  closers.push(() => {
    server.close();
    server.closeAllConnections();
  });
  const address = server.address();
  if (address === null || typeof address === "string")
    throw new Error("Keep not on TCP");
  const { port } = address;
  return {
    raw,
    endpoint: { url: `http://${LOOPBACK}:${port}`, port: () => port },
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Every restricted row, as what a reader of the database alone would see. */
async function restrictedRows(raw: KeepStorage) {
  const found: { body: string; type: unknown; payload: unknown }[] = [];
  await everyBody(raw, (body) => {
    const stored: unknown = JSON.parse(body);
    if (!isRecord(stored) || !isRecord(stored.header))
      throw new Error("a stored row is not an event");
    const { type, visibility } = stored.header;
    if (isRestricted(visibility))
      found.push({ body, type, payload: stored.payload });
  });
  return found;
}

test.each(["INTAKE", "TRANSFER", "DISPATCH"] as const)(
  "%s passes over sealed storage and leaves no restricted payload readable",
  async (name) => {
    const { raw, endpoint } = await sealedEndpoint();
    await SCENARIOS[name](endpoint);
    const restricted = await restrictedRows(raw);
    expect(restricted.length).toBeGreaterThan(0);
    for (const row of restricted) {
      // An erased row holds null and no sealed text; every other, routing keys only.
      if (row.payload === null) continue;
      expect(sealingKeyOf(row.body)).toBe(keys.current.id);
      const kept = isRecord(row.payload) ? Object.keys(row.payload) : null;
      expect(ROUTING_KEYS[String(row.type)] ?? []).toEqual(
        expect.arrayContaining(kept ?? ["not an object"]),
      );
    }
  },
);
