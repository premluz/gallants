// The audit log on the device (ADR-028, decisions 7, 8 and 12): headers are paged from
// where the last sync stopped, kept apart from the event log, and a tampered one is
// dropped; the export reads only events held with their payloads. All data invented.
import { EVENT, type SignedEvent, withoutPayload } from "@gallants/protocol";
import {
  BRAN,
  CATO,
  CIRCLE,
  entityId,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import type { AuditSource } from "./audit.ts";
import { LocalStore } from "./store.ts";
import { openMemoryDriver } from "./wasm-driver.ts";

const KEEP = "https://keep.example";
const NOW = 1_800_000_000_000;

const post = (lamport: number) =>
  makeEvent({
    type: EVENT.postPublished,
    by: BRAN,
    entity: entityId(`post-${lamport}`),
    lamport,
    fields: { kind: "member", body: "Invented", media: [] },
  });

/** A Keep serving `pages` in turn, recording the cursors it was asked from. */
function fakeKeep(pages: readonly unknown[]) {
  const asked: (string | null)[] = [];
  const source: AuditSource = {
    keep: KEEP,
    audit: async (_scope, cursor) => {
      asked.push(cursor);
      const page = pages[asked.length - 1];
      if (page === undefined) throw new Error("no more pages");
      return page;
    },
  };
  return { source, asked };
}

const page = (headers: SignedEvent[], cursor: string, more: boolean) => ({
  headers,
  deliveries: headers.map((h) => ({
    event: h.id,
    persona: CATO.publicKey,
    at: NOW,
  })),
  cursor,
  more,
});

test("headers page in, verify, and stay apart from the event log", async () => {
  const store = new LocalStore(
    await openMemoryDriver(),
    ROOT.publicKey,
    () => NOW,
  );
  const [first, second] = [withoutPayload(post(1)), withoutPayload(post(2))];
  const forged = { ...withoutPayload(post(3)), id: "f".repeat(64) };
  const keep = fakeKeep([
    page([first, forged], "2", true),
    page([second], "3", false),
  ]);
  expect(await store.audit().sync(keep.source, CIRCLE)).toBe(2);
  expect(keep.asked).toEqual([null, "2"]);
  const log = store.audit().log(CIRCLE);
  expect(log.headers.map((h) => h.id)).toEqual([first.id, second.id]);
  expect(log.deliveries).toHaveLength(2);
  expect(log.syncedAt).toBe(NOW);
  expect(store.countEvents(CIRCLE)).toBe(0);
  const again = fakeKeep([page([], "3", false)]);
  await store.audit().sync(again.source, CIRCLE);
  expect(again.asked).toEqual(["3"]);
});

test("the export holds events with payloads, never a header", async () => {
  const store = new LocalStore(
    await openMemoryDriver(),
    ROOT.publicKey,
    () => NOW,
  );
  const held = post(1);
  store.record(held);
  await store
    .audit()
    .sync(
      fakeKeep([page([withoutPayload(post(2))], "1", false)]).source,
      CIRCLE,
    );
  expect(
    store
      .audit()
      .readable(CIRCLE)
      .map((e) => e.id),
  ).toEqual([held.id]);
  expect(store.audit().log("circle:never-synced").syncedAt).toBeNull();
});
