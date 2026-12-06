// The browser half of REQ-030: the account's root secret rests in IndexedDB, encrypted
// with an AES-GCM key that WebCrypto marks non-extractable. A copy of the browser's
// storage therefore holds no usable key. Page script on this origin can still ask the
// vault to open the secret, because signing needs it; Q-016 tracks that gap to TEST-004.
import { type Hex, isHex256 } from "@gallants/protocol";

export const VAULT_STORE = "rootSecret";
export const VAULT_RECORD = "account";
const DEFAULT_DB_NAME = "gallants.vault";
const DB_VERSION = 1;
const WRAP_ALGORITHM = "AES-GCM";
const WRAP_KEY_BITS = 256;
// 96 bits is the nonce length AES-GCM is specified for (NIST SP 800-38D).
const NONCE_BYTES = 12;

export interface SealedSecret {
  key: CryptoKey;
  nonce: Uint8Array<ArrayBuffer>;
  ciphertext: ArrayBuffer;
}

export interface RootSecretVault {
  hasSecret(): Promise<boolean>;
  /** Refuses when a secret is already stored: an account is never overwritten. */
  seal(rootSecret: Hex): Promise<void>;
  open(): Promise<Hex>;
}

export interface VaultOptions {
  idb: IDBFactory;
  subtle: SubtleCrypto;
  dbName?: string;
}

function settled<T>(request: IDBRequest<T>, action: string): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new Error(`Vault: ${action} failed`, { cause: request.error }));
  });
}

function openDatabase(idb: IDBFactory, dbName: string): Promise<IDBDatabase> {
  const request = idb.open(dbName, DB_VERSION);
  request.onupgradeneeded = () => {
    request.result.createObjectStore(VAULT_STORE);
  };
  return settled(request, `opening ${dbName}`);
}

function isSealedSecret(value: unknown): value is SealedSecret {
  return (
    typeof value === "object" &&
    value !== null &&
    "key" in value &&
    value.key instanceof CryptoKey &&
    "nonce" in value &&
    value.nonce instanceof Uint8Array &&
    "ciphertext" in value &&
    value.ciphertext instanceof ArrayBuffer
  );
}

export function createWebVault(options: VaultOptions): RootSecretVault {
  const { idb, subtle, dbName = DEFAULT_DB_NAME } = options;

  async function read(): Promise<SealedSecret | undefined> {
    const db = await openDatabase(idb, dbName);
    try {
      const store = db
        .transaction(VAULT_STORE, "readonly")
        .objectStore(VAULT_STORE);
      const stored: unknown = await settled(store.get(VAULT_RECORD), "reading");
      if (stored === undefined) return undefined;
      if (!isSealedSecret(stored)) {
        throw new Error(
          `Vault: the record in ${dbName} is not a sealed secret`,
        );
      }
      return stored;
    } finally {
      db.close();
    }
  }

  async function write(sealed: SealedSecret): Promise<void> {
    const db = await openDatabase(idb, dbName);
    try {
      const store = db
        .transaction(VAULT_STORE, "readwrite")
        .objectStore(VAULT_STORE);
      // add, not put: a second account written between the check and here must fail.
      await settled(
        store.add(sealed, VAULT_RECORD),
        "storing the sealed secret",
      );
    } finally {
      db.close();
    }
  }

  return {
    async hasSecret() {
      return (await read()) !== undefined;
    },

    async seal(rootSecret) {
      if (!isHex256(rootSecret)) {
        throw new TypeError("Vault: the root secret must be 32 bytes of hex");
      }
      if ((await read()) !== undefined) {
        throw new Error(`Vault: ${dbName} already holds a root secret`);
      }
      const key = await subtle.generateKey(
        { name: WRAP_ALGORITHM, length: WRAP_KEY_BITS },
        false,
        ["encrypt", "decrypt"],
      );
      const nonce = crypto.getRandomValues(new Uint8Array(NONCE_BYTES));
      const ciphertext = await subtle.encrypt(
        { name: WRAP_ALGORITHM, iv: nonce },
        key,
        new TextEncoder().encode(rootSecret),
      );
      await write({ key, nonce, ciphertext });
    },

    async open() {
      const sealed = await read();
      if (sealed === undefined) {
        throw new Error(`Vault: ${dbName} holds no root secret`);
      }
      const plain = await subtle.decrypt(
        { name: WRAP_ALGORITHM, iv: sealed.nonce },
        sealed.key,
        sealed.ciphertext,
      );
      const rootSecret = new TextDecoder().decode(plain);
      if (!isHex256(rootSecret)) {
        throw new Error(`Vault: the secret opened from ${dbName} is malformed`);
      }
      return rootSecret;
    },
  };
}
