import { readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import {
  DEFAULT_INTAKE,
  type IntakeConfig,
  MAX_STAMP_BITS,
} from "./intake/intake.ts";
import { Keep } from "./keep.ts";
import { openNodeDriver } from "./node-driver.ts";
import { pushHostsFrom } from "./push/pushHosts.ts";
import { type Sender, WebPushSender } from "./push/senders.ts";
import { requestLimitsFrom } from "./requestLimits.ts";
import { dailyRetention } from "./retentionJob.ts";
import { storageWith } from "./sealing/open.ts";
import { payloadKeysOf } from "./sealing/payloadKeys.ts";
import { createKeepServer } from "./server.ts";
import type { KeepStorage } from "./storage/keep-storage.ts";
import { postgresStorage } from "./storage/postgres-storage.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import { VerifierPool } from "./verify/verify-pool.ts";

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

/** KEEP_VERIFY_THREADS, or every core the process may use (TASK-025). */
function verifyThreads(): number {
  const set = process.env.KEEP_VERIFY_THREADS;
  if (set === undefined || set === "") return availableParallelism();
  const threads = Number(set);
  if (!Number.isInteger(threads) || threads < 1) {
    throw new Error("KEEP_VERIFY_THREADS must be a whole number of at least 1");
  }
  return threads;
}

/** KEEP_INTAKE_BITS and KEEP_EMERGENCY_NUMBER, each optional (ADR-021). */
function intake(): IntakeConfig {
  const set = process.env.KEEP_INTAKE_BITS;
  const bits =
    set === undefined || set === "" ? DEFAULT_INTAKE.bits : Number(set);
  if (!Number.isInteger(bits) || bits < 0 || bits > MAX_STAMP_BITS) {
    throw new Error(
      `KEEP_INTAKE_BITS must be a whole number up to ${MAX_STAMP_BITS}`,
    );
  }
  return {
    ...DEFAULT_INTAKE,
    bits,
    emergency: process.env.KEEP_EMERGENCY_NUMBER ?? DEFAULT_INTAKE.emergency,
  };
}

/** The Keep's own package version, for its status (ADR-028, decision 13). */
function version(): string {
  const file = new URL("../package.json", import.meta.url);
  const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
  const found =
    typeof parsed === "object" && parsed !== null && "version" in parsed
      ? parsed.version
      : undefined;
  if (typeof found !== "string") throw new Error(`${file} names no version`);
  return found;
}

const VAPID = ["KEEP_VAPID_PUBLIC", "KEEP_VAPID_PRIVATE", "KEEP_VAPID_SUBJECT"];

/** Web push is on when the host set all three VAPID settings (ADR-029, decision 8). */
function senders(): Sender[] {
  const [publicKey = "", privateKey = "", subject = ""] = VAPID.map(
    (name) => process.env[name] ?? "",
  );
  const given = [publicKey, privateKey, subject].filter((v) => v !== "");
  if (given.length === 0) return [];
  if (given.length < VAPID.length) {
    throw new Error(`set all of ${VAPID.join(", ")} for web push, or none`);
  }
  return [new WebPushSender({ subject, publicKey, privateKey })];
}

const verifier = new VerifierPool(verifyThreads(), (error) => {
  // The container's restart policy brings the Keep back with fresh threads.
  console.error(`a verifier thread failed: ${error.message}`);
  process.exit(1);
});
const filed = await storageWith(storage(), payloadKeysOf(process.env), (line) =>
  console.error(line),
);
const keep = await Keep.open(filed, required("KEEP_ROOT"), verifier);
dailyRetention(keep, (line) => console.error(line));
const server = createKeepServer(keep, {
  log: (line) => console.error(line),
  now: Date.now,
  // Set by the Compose stack, where Caddy is the only way in.
  trustProxy: process.env.KEEP_TRUST_PROXY === "1",
  intake: intake(),
  limits: requestLimitsFrom(process.env),
  version: version(),
  senders: senders(),
  pushHosts: pushHostsFrom(process.env),
});
server.listen(port, () => console.error(`Keep listening on port ${port}`));
