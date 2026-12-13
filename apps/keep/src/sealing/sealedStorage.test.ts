// TASK-073: a Keep over sealed storage works as before, and the database it leaves
// holds no restricted payload in plain text (ADR-031).
import { EVENT, parseEvent } from "@gallants/protocol";
import {
  BRAN,
  DARA,
  entityId,
  makeEvent,
  ROOT,
  reportFields,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { Keep } from "../keep.ts";
import { openNodeDriver } from "../node-driver.ts";
import type { KeepStorage } from "../storage/keep-storage.ts";
import { sqliteStorage } from "../storage/sqlite-storage.ts";
import { redaction } from "../testing/erasure-scenario.ts";
import { found } from "../testing/harness.ts";
import { CIRCLE, roles } from "../testing/scenario.ts";
import { storageWith, UNSEALED_NOTICE } from "./open.ts";
import { payloadKeysFrom } from "./payloadKeys.ts";
import { sealingKeyOf } from "./seal.ts";
import { everyBody, reseal } from "./sealedStorage.ts";

const FIRST = "11".repeat(32);
const SECOND = "22".repeat(32);
const NEED = "Invented need behind the green door";
const keys = payloadKeysFrom(FIRST, "test");
const quiet = () => undefined;

const need = makeEvent({
  type: EVENT.reportSubmitted,
  by: DARA,
  entity: entityId("sealed-report"),
  lamport: 9,
  visibility: "role:warden+participants",
  fields: reportFields(NEED),
});

async function rawDump(raw: KeepStorage): Promise<string> {
  const bodies: string[] = [];
  await everyBody(raw, (body) => {
    bodies.push(body);
  });
  return bodies.join("\n");
}

async function sealedKeep() {
  const raw = sqliteStorage(openNodeDriver(":memory:"));
  const keep = await Keep.open(
    await storageWith(raw, keys, quiet),
    ROOT.publicKey,
  );
  await found(keep);
  const outcomes = await keep.push([...roles, need]);
  expect(outcomes.every((o) => o.status === "accepted")).toBe(true);
  return { raw, keep };
}

async function readBy(keep: Keep, reader: string) {
  const page = await keep.pull(CIRCLE, null, reader);
  return page.events.map(parseEvent).find((event) => event?.id === need.id);
}

test("the Warden and the reporter read the Report; the database does not hold it", async () => {
  const { raw, keep } = await sealedKeep();
  expect((await readBy(keep, BRAN.publicKey))?.payload).toEqual(need.payload);
  expect((await readBy(keep, DARA.publicKey))?.payload).toEqual(need.payload);
  const dump = await rawDump(raw);
  expect(dump).not.toContain(NEED);
  expect(dump).toContain(need.id);
  expect(dump).toContain('"role":"warden"');
});

test("an erasure removes the sealed payload too", async () => {
  const { raw, keep } = await sealedKeep();
  await keep.push([redaction(DARA, need, "sealed-erasure")]);
  expect((await readBy(keep, BRAN.publicKey))?.payload).toBeNull();
  const held = await raw.stored(need.id);
  expect(held === null ? null : sealingKeyOf(held.body)).toBeNull();
});

test("a Keep does not start over rows it cannot open; re-sealing moves them to a new key", async () => {
  const { raw } = await sealedKeep();
  const lines: string[] = [];
  await expect(storageWith(raw, null, quiet)).rejects.toThrow("sealed under");
  const other = payloadKeysFrom(SECOND, "test");
  await expect(storageWith(raw, other, quiet)).rejects.toThrow("sealed under");
  const both = payloadKeysFrom(`${SECOND}\n${FIRST}`, "test");
  expect(await reseal(raw, both)).toBeGreaterThan(0);
  expect(await reseal(raw, both)).toBe(0);
  const keep = await Keep.open(
    await storageWith(raw, other, quiet),
    ROOT.publicKey,
  );
  expect((await readBy(keep, BRAN.publicKey))?.payload).toEqual(need.payload);
  const plain = sqliteStorage(openNodeDriver(":memory:"));
  await storageWith(plain, null, (line) => lines.push(line));
  expect(lines).toEqual([UNSEALED_NOTICE]);
});
