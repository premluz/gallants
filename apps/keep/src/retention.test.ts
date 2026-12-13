// Retention in the Keep's storage on SQLite (ADR-034, ADR-036; part of TEST-025); the
// same scenario runs on PostgreSQL in test:postgres.
import { ROOT } from "@gallants/protocol/testing";
import { openMemoryDriver } from "@gallants/store/wasm";
import { expect, test } from "vitest";
import { Keep } from "./keep.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import { retentionScenario } from "./testing/retention-scenario.ts";

test("what is due loses its payloads, is served without them, and takes none later", async () => {
  const storage = sqliteStorage(await openMemoryDriver());
  const clock = { now: 0 };
  const keep = await Keep.open(
    storage,
    ROOT.publicKey,
    undefined,
    () => clock.now,
  );
  await expect(retentionScenario(keep, storage, clock)).resolves.toContain(
    "retired 4 entities",
  );
});
