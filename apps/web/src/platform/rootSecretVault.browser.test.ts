import { generateRootSecret } from "@gallants/protocol";
import { afterEach, expect, test } from "vitest";
import {
  createSealedRecord,
  createWebVault,
  type RootSecretVault,
  VAULT_RECORD,
  VAULT_STORE,
} from "./rootSecretVault.ts";

const used: string[] = [];

function vaultFor(dbName: string): RootSecretVault {
  return createWebVault({ idb: indexedDB, subtle: crypto.subtle, dbName });
}

function freshName(): string {
  const dbName = `vault-test-${crypto.randomUUID()}`;
  used.push(dbName);
  return dbName;
}

function rawRecord(dbName: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open(dbName);
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const reading = db
        .transaction(VAULT_STORE, "readonly")
        .objectStore(VAULT_STORE)
        .get(VAULT_RECORD);
      reading.onerror = () => reject(reading.error);
      reading.onsuccess = () => {
        db.close();
        resolve(reading.result);
      };
    };
  });
}

afterEach(() => {
  for (const dbName of used.splice(0)) indexedDB.deleteDatabase(dbName);
});

test("an empty vault holds nothing and refuses to open", async () => {
  const vault = vaultFor(freshName());
  expect(await vault.hasSecret()).toBe(false);
  await expect(vault.open()).rejects.toThrow(/holds no root secret/);
});

test("a sealed secret opens again from a new vault on the same storage", async () => {
  const dbName = freshName();
  const rootSecret = generateRootSecret();
  await vaultFor(dbName).seal(rootSecret);

  const reopened = vaultFor(dbName);
  expect(await reopened.hasSecret()).toBe(true);
  expect(await reopened.open()).toBe(rootSecret);
});

test("an account is never overwritten", async () => {
  const dbName = freshName();
  const first = generateRootSecret();
  await vaultFor(dbName).seal(first);
  await expect(vaultFor(dbName).seal(generateRootSecret())).rejects.toThrow(
    /already holds a root secret/,
  );
  expect(await vaultFor(dbName).open()).toBe(first);
});

test("a malformed secret is refused before anything is stored", async () => {
  const vault = vaultFor(freshName());
  await expect(vault.seal("not-a-secret")).rejects.toThrow(TypeError);
  expect(await vault.hasSecret()).toBe(false);
});

test("storage holds only ciphertext and a key that cannot be exported", async () => {
  const dbName = freshName();
  const rootSecret = generateRootSecret();
  await vaultFor(dbName).seal(rootSecret);

  const record = await rawRecord(dbName);
  if (
    typeof record !== "object" ||
    record === null ||
    !("key" in record) ||
    !(record.key instanceof CryptoKey) ||
    !("ciphertext" in record) ||
    !(record.ciphertext instanceof ArrayBuffer)
  ) {
    throw new Error("the stored record is not a sealed secret");
  }
  expect(record.key.extractable).toBe(false);
  await expect(crypto.subtle.exportKey("raw", record.key)).rejects.toThrow();
  const stored = new TextDecoder().decode(record.ciphertext);
  expect(stored).not.toContain(rootSecret);
});

test("a sealed record beside the secret can be replaced and never touches the secret", async () => {
  const dbName = freshName();
  const options = { idb: indexedDB, subtle: crypto.subtle, dbName };
  const record = createSealedRecord(options, "bundle");
  expect(await record.read()).toBeNull();
  await record.write("first");
  await record.write("second");
  expect(await createSealedRecord(options, "bundle").read()).toBe("second");
  expect(await vaultFor(dbName).hasSecret()).toBe(false);
  expect(() => createSealedRecord(options, VAULT_RECORD)).toThrow(
    /root secret/,
  );
});
