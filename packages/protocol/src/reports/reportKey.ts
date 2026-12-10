// The one-use key a Visitor's Report is signed with (ADR-021, decisions 4 and 5). Its
// secret is the status code: whoever holds it is the Report's creator.

import {
  generateRootSecret,
  type Hex,
  isHex256,
  type KeyPair,
  publicKeyOf,
} from "../crypto.ts";

/** A fresh Ed25519 key from the platform's secure random source. */
export function drawReportKey(): KeyPair {
  const secretKey = generateRootSecret();
  return { secretKey, publicKey: publicKeyOf(secretKey) };
}

/** The code shown to the reporter and carried in the status link's fragment. */
export function reportCodeOf(key: KeyPair): string {
  return key.secretKey;
}

/** Null when the text is not a status code. */
export function reportKeyFromCode(code: string): KeyPair | null {
  const secretKey: Hex = code.trim().toLowerCase();
  if (!isHex256(secretKey)) return null;
  return { secretKey, publicKey: publicKeyOf(secretKey) };
}
