// Redaction in the Keep's storage on SQLite (ADR-009, REQ-024; part of TEST-002); the
// same scenario runs on PostgreSQL in test:postgres.
import { ROOT } from "@gallants/protocol/testing";
import { openMemoryDriver } from "@gallants/store/wasm";
import { expect, test } from "vitest";
import { Keep } from "./keep.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import { erasureScenario } from "./testing/erasure-scenario.ts";

test("the author's redaction erases the payload either way; no one else's does", async () => {
  const storage = sqliteStorage(await openMemoryDriver());
  const keep = await Keep.open(storage, ROOT.publicKey);
  await expect(erasureScenario(keep, storage)).resolves.toContain("erased");
});
