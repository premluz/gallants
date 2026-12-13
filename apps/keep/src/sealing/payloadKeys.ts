// The keys that seal restricted payloads at rest (ADR-031, decisions 4 and 5): 32
// random bytes each, one per line as hex, in a file outside the database. The first
// seals; all open, so a key can be replaced by re-sealing under a new first line.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export const PAYLOAD_KEY_FILE_SETTING = "KEEP_PAYLOAD_KEY_FILE";
const KEY = /^[0-9a-f]{64}$/;
const ID_BYTES = 8;

export type PayloadKey = { id: string; bytes: Buffer };
export type PayloadKeys = {
  current: PayloadKey;
  byId: ReadonlyMap<string, PayloadKey>;
};

/** A key's name in a sealed body: the start of its SHA-256, never the key. */
function keyOf(hex: string): PayloadKey {
  const bytes = Buffer.from(hex, "hex");
  const digest = createHash("sha256").update(bytes).digest();
  return { id: digest.subarray(0, ID_BYTES).toString("hex"), bytes };
}

export function payloadKeysFrom(text: string, where: string): PayloadKeys {
  const lines = text.split("\n").map((line) => line.trim());
  const given = lines.filter((line) => line !== "");
  const bad = given.findIndex((line) => !KEY.test(line));
  if (bad >= 0) {
    throw new Error(`${where}: key ${bad + 1} is not 64 hex characters`);
  }
  const [current, ...older] = given.map(keyOf);
  if (current === undefined) throw new Error(`${where} holds no key`);
  const all = [current, ...older].map((key) => [key.id, key] as const);
  return { current, byId: new Map(all) };
}

/** The keys in the file the host named, or null when it named none. */
export function payloadKeysOf(
  env: Readonly<Record<string, string | undefined>>,
): PayloadKeys | null {
  const file = env[PAYLOAD_KEY_FILE_SETTING];
  if (file === undefined || file === "") return null;
  return payloadKeysFrom(readFileSync(file, "utf8"), file);
}
