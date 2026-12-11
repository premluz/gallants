// Chronicle images on the device (ADR-025, decision 9): an image made here waits to be
// uploaded; one fetched from the Keep never does. The data is invented.
import { ROOT } from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { LocalStore } from "./store.ts";
import { openMemoryDriver } from "./wasm-driver.ts";

const MINE = "a".repeat(64);
const FETCHED = "b".repeat(64);

test("an image made here waits for upload until sent; a fetched one never waits", async () => {
  const store = new LocalStore(await openMemoryDriver(), ROOT.publicKey);
  store.keepMedia(MINE, "bWluZQ==");
  store.cacheMedia(FETCHED, "ZmV0Y2hlZA==");
  expect(store.pendingMedia()).toEqual([{ name: MINE, data: "bWluZQ==" }]);
  expect(store.media(FETCHED)).toBe("ZmV0Y2hlZA==");
  expect(store.media("c".repeat(64))).toBeNull();
  store.mediaSent(MINE);
  expect(store.pendingMedia()).toEqual([]);
  expect(store.media(MINE)).toBe("bWluZQ==");
});
