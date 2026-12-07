import assert from "node:assert/strict";
import {
  bundleDelete,
  deriveBundleKeys,
  openBundle,
  sealBundle,
} from "@gallants/protocol";
import type { KeepEndpoint } from "./sync-scenarios.ts";

const ROOT_SECRET = "66".repeat(32);
const AT = Date.UTC(2027, 0, 15);
const STATUS_CONFLICT = 409;

/**
 * ADR-018 against any running Keep, so the PostgreSQL storage is exercised too: store,
 * find, replace, refuse a replayed write, delete. Needs an empty Keep.
 */
export async function bundleScenario(keep: KeepEndpoint): Promise<object> {
  const keys = await deriveBundleKeys("quill harbour meadow", "Wren", () => {});
  const post = (path: string, body: unknown) =>
    fetch(`${keep.url}${path}`, { method: "POST", body: JSON.stringify(body) });
  const lookup = async () =>
    (await (await fetch(`${keep.url}/bundle?locator=${keys.locator}`)).json())
      .bundle;

  const first = await sealBundle(ROOT_SECRET, keys, AT);
  assert.equal((await post("/bundle", first)).status, 200);
  assert.equal(await openBundle(await lookup(), keys), ROOT_SECRET);
  const newer = await sealBundle(ROOT_SECRET, keys, AT + 1);
  assert.equal((await post("/bundle", newer)).status, 200);
  assert.equal((await post("/bundle", first)).status, STATUS_CONFLICT);
  assert.deepEqual(await lookup(), newer);
  assert.equal(
    (await post("/bundle/delete", bundleDelete(keys, AT + 2))).status,
    200,
  );
  assert.equal(await lookup(), null);
  return { stored: true, replaced: true, replayRefused: true, deleted: true };
}
