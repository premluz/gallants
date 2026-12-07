import { once } from "node:events";
import {
  bundleDelete,
  deriveBundleKeys,
  openBundle,
  sealBundle,
} from "@gallants/protocol";
import { DARA } from "@gallants/protocol/testing";
import { afterEach, expect, test } from "vitest";
import { BUNDLE_LOOKUPS_PER_WINDOW, BUNDLE_WINDOW_MS } from "./bundleRoutes.ts";
import { Keep } from "./keep.ts";
import { openNodeDriver } from "./node-driver.ts";
import { createKeepServer } from "./server.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import { closeAll, httpFixture } from "./testing/http-fixture.ts";
import { ROOT } from "./testing/scenario.ts";

afterEach(closeAll);

const ROOT_SECRET = "55".repeat(32);
const AT = Date.UTC(2027, 0, 15);
const ignore = () => undefined;
const keys = await deriveBundleKeys("quill harbour meadow", "Wren", ignore);
const stranger = await deriveBundleKeys("quill harbour meadow", "Ines", ignore);

async function keepAt() {
  const { transport, keepClock, log } = await httpFixture(DARA, null);
  const url = transport.keep;
  const post = (path: string, body: unknown) =>
    fetch(`${url}${path}`, { method: "POST", body: JSON.stringify(body) });
  const lookup = (locator: string, headers: Record<string, string> = {}) =>
    fetch(`${url}/bundle?locator=${locator}`, { headers });
  return { post, lookup, keepClock, log };
}

test("a stored bundle is found by its locator alone and opens with the passphrase's keys", async () => {
  const { post, lookup } = await keepAt();
  const bundle = await sealBundle(ROOT_SECRET, keys, AT);
  expect((await post("/bundle", bundle)).status).toBe(200);

  const found = await (await lookup(keys.locator)).json();
  expect(found).toEqual({ bundle });
  expect(await openBundle(found.bundle, keys)).toBe(ROOT_SECRET);
  expect(await (await lookup(stranger.locator)).json()).toEqual({
    bundle: null,
  });
});

test("only the bundle's own key may replace it, only with something newer", async () => {
  const { post, lookup } = await keepAt();
  const first = await sealBundle(ROOT_SECRET, keys, AT);
  await post("/bundle", first);
  const newer = await sealBundle(ROOT_SECRET, keys, AT + 1);
  expect((await post("/bundle", newer)).status).toBe(200);
  // A captured older write, sent again, changes nothing.
  expect((await post("/bundle", first)).status).toBe(409);

  const squatter = {
    ...(await sealBundle(ROOT_SECRET, stranger, AT + 2)),
    locator: keys.locator,
  };
  expect((await post("/bundle", squatter)).status).toBe(400);
  expect((await post("/bundle", { ...newer, at: AT + 3 })).status).toBe(400);
  expect(await (await lookup(keys.locator)).json()).toEqual({ bundle: newer });
});

test("a delete removes the bundle; a captured delete cannot remove a later one", async () => {
  const { post, lookup } = await keepAt();
  await post("/bundle", await sealBundle(ROOT_SECRET, keys, AT));
  const remove = bundleDelete(keys, AT + 1);
  expect((await post("/bundle/delete", remove)).status).toBe(200);
  expect(await (await lookup(keys.locator)).json()).toEqual({ bundle: null });

  const later = await sealBundle(ROOT_SECRET, keys, AT + 2);
  await post("/bundle", later);
  expect((await post("/bundle/delete", remove)).status).toBe(409);
  expect(
    (await post("/bundle/delete", bundleDelete(stranger, AT + 3))).status,
  ).toBe(200);
  expect(await (await lookup(keys.locator)).json()).toEqual({ bundle: later });
});

test("lookups from one address are limited per window", async () => {
  const { lookup, keepClock } = await keepAt();
  for (let n = 0; n < BUNDLE_LOOKUPS_PER_WINDOW; n++) {
    expect((await lookup(keys.locator)).status).toBe(200);
  }
  expect((await lookup(keys.locator)).status).toBe(429);
  keepClock.now += BUNDLE_WINDOW_MS;
  expect((await lookup(keys.locator)).status).toBe(200);
  expect((await lookup("not-a-locator")).status).toBe(400);
});

test("behind the proxy, the limit counts the address the proxy forwards", async () => {
  const keep = await Keep.open(
    sqliteStorage(openNodeDriver(":memory:")),
    ROOT.publicKey,
  );
  const server = createKeepServer(keep, {
    log: ignore,
    now: () => 0,
    trustProxy: true,
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("the Keep is not listening on a TCP port");
  }
  const from = (client: string) =>
    fetch(`http://127.0.0.1:${address.port}/bundle?locator=${keys.locator}`, {
      headers: { "x-forwarded-for": `203.0.113.9, ${client}` },
    });
  try {
    for (let n = 0; n < BUNDLE_LOOKUPS_PER_WINDOW; n++) await from("10.0.0.1");
    expect((await from("10.0.0.1")).status).toBe(429);
    expect((await from("10.0.0.2")).status).toBe(200);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
