// Moderation and the audit log in the Keep on SQLite (ADR-028, TEST-021's Keep part);
// the same scenario runs on PostgreSQL in test:postgres.
import { ROOT } from "@gallants/protocol/testing";
import { openMemoryDriver } from "@gallants/store/wasm";
import { expect, test } from "vitest";
import { Keep } from "./keep.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import type { Clock } from "./testing/harness.ts";
import { moderationScenario } from "./testing/moderation-scenario.ts";

test("removal erases, suspensions hold by the Keep's clock, the audit log and status serve only their holders", async () => {
  const storage = sqliteStorage(await openMemoryDriver());
  const clock: Clock = { now: 0 };
  const keep = await Keep.open(
    storage,
    ROOT.publicKey,
    undefined,
    () => clock.now,
  );
  await expect(moderationScenario(keep, storage, clock)).resolves.toContain(
    "audit",
  );
});
