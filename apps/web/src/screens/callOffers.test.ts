import { describe, expect, test } from "vitest";
import {
  loadOffers,
  OFFERS_KEY,
  type OfferStorage,
  toggleOffer,
} from "./callOffers.ts";

function memoryStorage(initial?: string): OfferStorage & { saved(): string } {
  const items = new Map<string, string>();
  if (initial !== undefined) {
    items.set(OFFERS_KEY, initial);
  }
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value);
    },
    saved: () => items.get(OFFERS_KEY) ?? "",
  };
}

describe("Call offers kept on the device", () => {
  test("start empty when nothing is stored", () => {
    expect(loadOffers(memoryStorage()).size).toBe(0);
  });

  test("an offer survives a reload, and withdrawing removes it", () => {
    const storage = memoryStorage();
    const offered = toggleOffer(storage, loadOffers(storage), "call-2");
    expect([...loadOffers(storage)]).toEqual(["call-2"]);
    expect(offered.has("call-2")).toBe(true);

    const withdrawn = toggleOffer(storage, loadOffers(storage), "call-2");
    expect(withdrawn.has("call-2")).toBe(false);
    expect(loadOffers(storage).size).toBe(0);
  });

  test("leaves offers on other Calls alone", () => {
    const storage = memoryStorage('["call-1","call-3"]');
    toggleOffer(storage, loadOffers(storage), "call-3");
    expect(storage.saved()).toBe('["call-1"]');
  });

  test("fails loudly on stored data that is not a list of ids", () => {
    expect(() => loadOffers(memoryStorage('{"call-1":true}'))).toThrow(
      /not a list of Call ids/,
    );
  });
});
