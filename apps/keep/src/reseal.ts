// Seals every restricted payload under the first key of the key file (ADR-031,
// decision 5): run once when a key is first set, and again after a new key is put
// first, before the old one is removed. Run with the Keep stopped.
import { openNodeDriver } from "./node-driver.ts";
import { payloadKeysOf } from "./sealing/payloadKeys.ts";
import { reseal } from "./sealing/sealedStorage.ts";
import { postgresStorage } from "./storage/postgres-storage.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";

const keys = payloadKeysOf(process.env);
if (keys === null) throw new Error("set KEEP_PAYLOAD_KEY_FILE to re-seal");
const url = process.env.KEEP_DATABASE_URL;
const file = process.env.KEEP_DB;
if ((url ?? "") === "" && (file ?? "") === "") {
  throw new Error("set KEEP_DATABASE_URL or KEEP_DB");
}
const raw =
  url !== undefined && url !== ""
    ? postgresStorage(url)
    : sqliteStorage(openNodeDriver(file ?? ""));
await raw.migrate();
const count = await reseal(raw, keys);
await raw.close();
console.log(`re-sealed ${count} payloads under key ${keys.current.id}`);
