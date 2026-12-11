import { ed25519 } from "@noble/curves/ed25519.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import {
  bytesToHex,
  hexToBytes,
  randomBytes,
  utf8ToBytes,
} from "@noble/hashes/utils.js";

/** Lowercase hexadecimal. Keys, ids, hashes and signatures all travel in this form. */
export type Hex = string;

export type KeyPair = { secretKey: Hex; publicKey: Hex };
export type PersonaKind = "named" | "masked";

const SEED_BYTES = 32;
const PERSONA_INFO_PREFIX = "gallants/v1/persona/";

const HEX_128_BIT = /^[0-9a-f]{32}$/;
const HEX_256_BIT = /^[0-9a-f]{64}$/;
const HEX_512_BIT = /^[0-9a-f]{128}$/;

export function isHex128(value: unknown): value is Hex {
  return typeof value === "string" && HEX_128_BIT.test(value);
}

export function isHex256(value: unknown): value is Hex {
  return typeof value === "string" && HEX_256_BIT.test(value);
}

export function isHex512(value: unknown): value is Hex {
  return typeof value === "string" && HEX_512_BIT.test(value);
}

export function sha256Hex(text: string): Hex {
  return bytesToHex(sha256(utf8ToBytes(text)));
}

/** The name an image travels under (ADR-025, decision 9): the SHA-256 of its bytes. */
export function sha256HexOfBytes(bytes: Uint8Array): Hex {
  return bytesToHex(sha256(bytes));
}

export function sha256Bytes(text: string): Uint8Array {
  return sha256(utf8ToBytes(text));
}

export function publicKeyOf(secretKey: Hex): Hex {
  return bytesToHex(ed25519.getPublicKey(hexToBytes(secretKey)));
}

export function signHex(message: Hex, secretKey: Hex): Hex {
  return bytesToHex(ed25519.sign(hexToBytes(message), hexToBytes(secretKey)));
}

/** False for a wrong signature and for a key or signature that is not a valid encoding. */
export function verifyHex(
  signature: Hex,
  message: Hex,
  publicKey: Hex,
): boolean {
  if (!isHex512(signature) || !isHex256(message) || !isHex256(publicKey)) {
    return false;
  }
  // Strict RFC 8032 verification: one signature per message and key, in every runtime.
  return ed25519.verify(
    hexToBytes(signature),
    hexToBytes(message),
    hexToBytes(publicKey),
    { zip215: false },
  );
}

/** A new account's root secret, from the platform's secure random source (REQ-030). */
export function generateRootSecret(): Hex {
  return bytesToHex(randomBytes(SEED_BYTES));
}

function derivePersona(rootSecret: Hex, kind: PersonaKind): KeyPair {
  const seed = hkdf(
    sha256,
    hexToBytes(rootSecret),
    undefined,
    utf8ToBytes(PERSONA_INFO_PREFIX + kind),
    SEED_BYTES,
  );
  const secretKey = bytesToHex(seed);
  return { secretKey, publicKey: publicKeyOf(secretKey) };
}

/** One root secret gives two key pairs that nobody else can link (ADR-003). */
export function derivePersonaKeys(
  rootSecret: Hex,
): Record<PersonaKind, KeyPair> {
  if (!isHex256(rootSecret)) {
    throw new TypeError(
      "derivePersonaKeys: the root secret must be 32 bytes of hex",
    );
  }
  return {
    named: derivePersona(rootSecret, "named"),
    masked: derivePersona(rootSecret, "masked"),
  };
}
