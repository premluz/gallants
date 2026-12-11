// The store worker's image calls (ADR-025, decision 9): keep one this device made, and
// read one, from the device or else from the Keep, which serves it only to a reader of
// an event citing it.
import { type Hex, isHex256, type KeyPair } from "@gallants/protocol";

export type ImageCall =
  | { kind: "keepImage"; name: Hex; data: string }
  | { kind: "image"; name: Hex; keep: string; identity: KeyPair };

export function parseIdentity(input: unknown): KeyPair | null {
  if (typeof input !== "object" || input === null) return null;
  const { secretKey, publicKey } = Object.fromEntries(Object.entries(input));
  return isHex256(secretKey) && isHex256(publicKey)
    ? { secretKey, publicKey }
    : null;
}

export function parseImageCall(
  input: Record<string, unknown>,
): ImageCall | null {
  const { kind, name, data, keep } = input;
  if (!isHex256(name)) return null;
  if (kind === "keepImage" && typeof data === "string") {
    return { kind, name, data };
  }
  const identity = parseIdentity(input.identity);
  if (kind === "image" && typeof keep === "string" && identity !== null) {
    return { kind, name, keep, identity };
  }
  return null;
}

/** The image as base64, or null when neither the device nor the Keep has it for us. */
export function parseImage(value: unknown): string | null {
  if (value === null || typeof value === "string") return value;
  throw new Error("store client: the worker sent a malformed image");
}
