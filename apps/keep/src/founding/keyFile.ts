// The Order's founding key as a file (ADR-032, decision 5). It is made and read on a
// machine with no network, and the file is the only place its secret half exists.
import { readFile, stat, writeFile } from "node:fs/promises";
import {
  generateRootSecret,
  type Hex,
  isHex256,
  type KeyPair,
  publicKeyOf,
} from "@gallants/protocol";

const OWNER_ONLY = 0o600;
const GROUP_AND_OTHERS = 0o077;

/** A key pair nobody has seen before. */
export function newKeyPair(): KeyPair {
  // An Ed25519 secret is 32 bytes from the secure random source, as an account's is.
  const secretKey = generateRootSecret();
  return { secretKey, publicKey: publicKeyOf(secretKey) };
}

/** Writes a new founding key to `path` and returns its public half. */
export async function createKeyFile(path: string): Promise<Hex> {
  const { secretKey, publicKey } = newKeyPair();
  // `wx` refuses an existing file: replacing a founding key ends the Order it founded.
  await writeFile(path, `${secretKey}\n`, { flag: "wx", mode: OWNER_ONLY });
  return publicKey;
}

/** Reads a founding key, refusing a file that anyone but its owner can open. */
export async function readKeyFile(path: string): Promise<KeyPair> {
  const { mode } = await stat(path);
  if ((mode & GROUP_AND_OTHERS) !== 0) {
    throw new Error(`${path} is open to other users: set it to owner-only`);
  }
  const secretKey = (await readFile(path, "utf8")).trim();
  if (!isHex256(secretKey)) {
    throw new Error(`${path} holds no founding key: 64 hex characters`);
  }
  return { secretKey, publicKey: publicKeyOf(secretKey) };
}
