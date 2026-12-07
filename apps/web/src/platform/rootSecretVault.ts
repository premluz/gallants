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

function recordsIn(options: VaultOptions) {
  const { idb, dbName = DEFAULT_DB_NAME } = options;

  async function read(record: string): Promise<SealedSecret | undefined> {
    const db = await openDatabase(idb, dbName);
    try {
      const store = db
        .transaction(VAULT_STORE, "readonly")
        .objectStore(VAULT_STORE);
      const stored: unknown = await settled(store.get(record), "reading");
      if (stored === undefined) return undefined;
      if (!isSealedSecret(stored)) {
        throw new Error(
          `Vault: the record ${record} in ${dbName} is not a sealed secret`,
        );
      }
      return stored;
    } finally {
      db.close();
    }
  }

  /** `add` refuses an existing record; `put` replaces it. */
  async function write(
    record: string,
    sealed: SealedSecret,
    mode: "add" | "put",
  ): Promise<void> {
    const db = await openDatabase(idb, dbName);
    try {
      const store = db
        .transaction(VAULT_STORE, "readwrite")
        .objectStore(VAULT_STORE);
      await settled(store[mode](sealed, record), `storing ${record}`);
    } finally {
      db.close();
    }
  }

  return { dbName, read, write };
}

/** Each record gets its own non-extractable key. */
async function sealText(
  subtle: SubtleCrypto,
  text: string,
): Promise<SealedSecret> {
  const key = await subtle.generateKey(
    { name: WRAP_ALGORITHM, length: WRAP_KEY_BITS },
    false,
    ["encrypt", "decrypt"],
  );
  const nonce = crypto.getRandomValues(new Uint8Array(NONCE_BYTES));
  const ciphertext = await subtle.encrypt(
    { name: WRAP_ALGORITHM, iv: nonce },
    key,
    new TextEncoder().encode(text),
  );
  return { key, nonce, ciphertext };
}

async function openText(
  subtle: SubtleCrypto,
  sealed: SealedSecret,
): Promise<string> {
  const plain = await subtle.decrypt(
    { name: WRAP_ALGORITHM, iv: sealed.nonce },
    sealed.key,
    sealed.ciphertext,
  );
  return new TextDecoder().decode(plain);
}

export function createWebVault(options: VaultOptions): RootSecretVault {
  const { subtle } = options;
  const { dbName, read, write } = recordsIn(options);
  return {
    async hasSecret() {
      return (await read(VAULT_RECORD)) !== undefined;
    },

    async seal(rootSecret) {
      if (!isHex256(rootSecret)) {
        throw new TypeError("Vault: the root secret must be 32 bytes of hex");
      }
      if ((await read(VAULT_RECORD)) !== undefined) {
        throw new Error(`Vault: ${dbName} already holds a root secret`);
      }
      // add, not put: a second account written between the check and here must fail.
      await write(VAULT_RECORD, await sealText(subtle, rootSecret), "add");
    },

    async open() {
      const sealed = await read(VAULT_RECORD);
      if (sealed === undefined) {
        throw new Error(`Vault: ${dbName} holds no root secret`);
      }
      const rootSecret = await openText(subtle, sealed);
      if (!isHex256(rootSecret)) {
        throw new Error(`Vault: the secret opened from ${dbName} is malformed`);
      }
      return rootSecret;
    },
  };
}

/** A replaceable text kept beside the root secret and sealed the same way. */
export interface SealedRecord {
  read(): Promise<string | null>;
  write(text: string): Promise<void>;
}

export function createSealedRecord(
  options: VaultOptions,
  record: string,
): SealedRecord {
  if (record === VAULT_RECORD) {
    throw new Error(`Vault: ${record} is the root secret's record`);
  }
  const { subtle } = options;
  const { read, write } = recordsIn(options);
  return {
    async read() {
      const sealed = await read(record);
      return sealed === undefined ? null : openText(subtle, sealed);
    },
    async write(text) {
      await write(record, await sealText(subtle, text), "put");
    },
  };
}
