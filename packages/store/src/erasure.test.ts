// Redaction in the device store (ADR-009, REQ-024; part of TEST-002): the author's
// redaction deletes the payload bytes of an event recorded here or pulled, whichever
// arrives first, and the tombstone verifies; anyone else's erases nothing.
import {
  EVENT,
  type KeyPair,
  type SignedEvent,
  verifyEvent,
} from "@gallants/protocol";
import {
  CATO,
  CIRCLE,
  DARA,
  entityId,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import type { SqlDriver } from "./sql.ts";
import { text } from "./sql.ts";
import { LocalStore } from "./store.ts";
import { openMemoryDriver } from "./wasm-driver.ts";
import type { KeepTransport } from "./wire.ts";

const WORDS = "Invented words to be erased";

const post = (label: string) =>
  makeEvent({
    type: EVENT.postPublished,
    by: DARA,
    entity: entityId(label),
    lamport: 4,
    fields: { kind: "member", body: WORDS, media: [] },
  });

const redaction = (by: KeyPair, target: SignedEvent, label: string) =>
  makeEvent({
    type: EVENT.redacted,
    by,
    entity: entityId(label),
    lamport: 5,
    fields: { target: target.id, reason: "deleted" },
  });

function stored(db: SqlDriver, id: string) {
  const [row] = db.all("select body from events where id = ?", [id]);
  if (row === undefined) throw new Error(`the store holds no ${id}`);
  const body = text(row, "body");
  const parsed: unknown = JSON.parse(body);
  return {
    hasWords: body.includes(WORDS),
    verdict: verifyEvent(parsed).status,
  };
}

function serving(events: readonly SignedEvent[]): KeepTransport {
  return {
    keep: "test",
    persona: DARA.publicKey,
    push: async (sent) => sent.map(({ id }) => ({ id, status: "accepted" })),
    pull: async () => ({
      events: [...events],
      cursor: "1",
      more: false,
      lineage: "a",
    }),
  };
}

test("the author's own redaction, recorded here, erases at once", async () => {
  const db = await openMemoryDriver();
  const store = new LocalStore(db, ROOT.publicKey);
  const target = post("device-own");
  store.record(target);
  expect(stored(db, target.id).hasWords).toBe(true);
  store.record(redaction(DARA, target, "device-redact"));
  expect(stored(db, target.id)).toEqual({ hasWords: false, verdict: "valid" });
});

test("pulled, a target after its redaction is filed erased; another's erases nothing", async () => {
  const db = await openMemoryDriver();
  const store = new LocalStore(db, ROOT.publicKey);
  const late = post("device-late");
  const kept = post("device-kept");
  const events = [
    redaction(DARA, late, "device-first"),
    late,
    kept,
    redaction(CATO, kept, "device-other"),
  ];
  await store.sync(serving(events), [], [CIRCLE]);
  expect(stored(db, late.id)).toEqual({ hasWords: false, verdict: "valid" });
  expect(stored(db, kept.id).hasWords).toBe(true);
});
