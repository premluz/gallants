import { Keep } from "./keep.ts";
import { openNodeDriver } from "./node-driver.ts";
import { createKeepServer } from "./server.ts";
import type { KeepStorage } from "./storage/keep-storage.ts";
import { postgresStorage } from "./storage/postgres-storage.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";

function required(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === "") {
    throw new Error(`${name} must be set to start the Keep`);
  }
  return value;
}

const port = Number(required("KEEP_PORT"));
if (!Number.isInteger(port)) throw new Error("KEEP_PORT must be a port number");
/** KEEP_DATABASE_URL selects PostgreSQL (the Compose stack); otherwise KEEP_DB, SQLite. */
function storage(): KeepStorage {
  const url = process.env.KEEP_DATABASE_URL;
  if (url !== undefined && url !== "") return postgresStorage(url);
  return sqliteStorage(openNodeDriver(required("KEEP_DB")));
}

const keep = await Keep.open(storage(), required("KEEP_ROOT"));
const server = createKeepServer(keep, {
  log: (line) => console.error(line),
  now: Date.now,
});
server.listen(port, () => console.error(`Keep listening on port ${port}`));
