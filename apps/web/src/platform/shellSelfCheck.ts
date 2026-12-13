// EXP-002 self-check for the native shell: proves secure key storage, native SQLite and
// the background runner work, and persist across a restart, from inside the unchanged web bundle. Compiled in
// only when VITE_SHELL_SELFCHECK=1 (see main.tsx); results go to the console, which the
// shell forwards to the device log. Not product code: TASK-007 evidence only.

import { BackgroundRunner } from "@capacitor/background-runner";
import { Capacitor } from "@capacitor/core";
import { CapacitorSQLite, SQLiteConnection } from "@capacitor-community/sqlite";
import { generateRootSecret } from "@gallants/protocol";
import { SecureStoragePlugin } from "capacitor-secure-storage-plugin";
import { deviceVault } from "./deviceVault.ts";
import type { RootSecretVault } from "./rootSecretVault.ts";

const TAG = "[exp002]";
const KEY_NAME = "exp002-test-key";
const KEY_BYTES = 32;
const FINGERPRINT_HEX_CHARS = 16;
const DB_NAME = "exp002";
const DB_VERSION = 1;
// Must match apps/mobile/capacitor.config.json and public/runners/sync-tick.js.
const RUNNER_LABEL = "org.gallants.exp002.sync";
const RUNNER_EVENT = "syncTick";

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function fingerprint(hex: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(hex),
  );
  return toHex(new Uint8Array(digest)).slice(0, FINGERPRINT_HEX_CHARS);
}

// A random test value standing in for a key; no real key material is created here.
async function checkSecureStorage(): Promise<string> {
  const { value: keys } = await SecureStoragePlugin.keys();
  if (keys.includes(KEY_NAME)) {
    const { value } = await SecureStoragePlugin.get({ key: KEY_NAME });
    return `secure-storage found fingerprint=${await fingerprint(value)}`;
  }
  const value = toHex(crypto.getRandomValues(new Uint8Array(KEY_BYTES)));
  await SecureStoragePlugin.set({ key: KEY_NAME, value });
  return `secure-storage created fingerprint=${await fingerprint(value)}`;
}

const wrongVault = (): never => {
  throw new Error(`${TAG} the browser vault was chosen inside a shell`);
};
const NOT_IN_A_SHELL: RootSecretVault = {
  hasSecret: async () => wrongVault(),
  seal: async () => wrongVault(),
  open: async () => wrongVault(),
};

// TASK-031: the app's own vault, chosen as the account service chooses it. On a
// simulator only: it seals a fresh secret that no account was made from.
async function checkVault(): Promise<string> {
  const vault = deviceVault(NOT_IN_A_SHELL);
  if (await vault.hasSecret()) {
    return `vault found fingerprint=${await fingerprint(await vault.open())}`;
  }
  await vault.seal(generateRootSecret());
  return `vault created fingerprint=${await fingerprint(await vault.open())}`;
}

function countFrom(rows: unknown): number {
  if (!Array.isArray(rows)) throw new Error(`${TAG} query returned no rows`);
  const last: unknown = rows.at(-1);
  if (typeof last === "object" && last !== null && "n" in last) {
    const n: unknown = last.n;
    if (typeof n === "number") return n;
  }
  throw new Error(`${TAG} unexpected count row: ${JSON.stringify(last)}`);
}

async function checkSqlite(): Promise<string> {
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  const db = await sqlite.createConnection(
    DB_NAME,
    false,
    "no-encryption",
    DB_VERSION,
    false,
  );
  await db.open();
  try {
    await db.execute(
      "CREATE TABLE IF NOT EXISTS launches (id INTEGER PRIMARY KEY, at TEXT NOT NULL);",
    );
    await db.run("INSERT INTO launches (at) VALUES (?);", [
      new Date().toISOString(),
    ]);
    const result = await db.query("SELECT COUNT(*) AS n FROM launches;");
    return `sqlite launches=${countFrom(result.values)}`;
  } finally {
    await sqlite.closeConnection(DB_NAME, false);
  }
}

// Dispatching runs the same runner file the OS wakes in the background, in its headless
// context; it proves the runner code works, not that the OS schedules it.
async function checkBackgroundRunner(): Promise<string> {
  const result: unknown = await BackgroundRunner.dispatchEvent({
    label: RUNNER_LABEL,
    event: RUNNER_EVENT,
    details: { source: "foreground" },
  });
  if (typeof result === "object" && result !== null && "n" in result) {
    return `background-runner dispatched n=${String(result.n)}`;
  }
  throw new Error(`${TAG} runner returned ${JSON.stringify(result)}`);
}

export async function runShellSelfCheck(): Promise<void> {
  const platform = Capacitor.getPlatform();
  if (!Capacitor.isNativePlatform()) {
    console.info(`${TAG} skipped: platform=${platform} is not native`);
    return;
  }
  console.info(`${TAG} platform=${platform}`);
  console.info(`${TAG} ${await checkSecureStorage()}`);
  console.info(`${TAG} ${await checkVault()}`);
  console.info(`${TAG} ${await checkSqlite()}`);
  console.info(`${TAG} ${await checkBackgroundRunner()}`);
  console.info(`${TAG} done`);
}
