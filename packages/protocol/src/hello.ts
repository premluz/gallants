import { type Hex, sha256Hex, signHex, verifyHex } from "./crypto.ts";

/**
 * Domain label for the `hello` proof (SPEC-005), so this signature can never be
 * mistaken for an event signature. Experimental in EXP-004; reviewed at TASK-012.
 */
export const HELLO_CONTEXT = "gallants/hello/v1";

function helloDigest(challenge: Hex): Hex {
  return sha256Hex(`${HELLO_CONTEXT}|${challenge}`);
}

/** The client's proof that it holds the persona's secret key. */
export function signHello(challenge: Hex, secretKey: Hex): Hex {
  return signHex(helloDigest(challenge), secretKey);
}

export function verifyHello(
  challenge: Hex,
  persona: Hex,
  signature: Hex,
): boolean {
  return verifyHex(signature, helloDigest(challenge), persona);
}
