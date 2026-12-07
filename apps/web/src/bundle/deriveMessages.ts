import { type BundleKeys, isHex256 } from "@gallants/protocol";
import { isRecord } from "../store/messages.ts";

export type DeriveRequest = { passphrase: string; recoveryName: string };

export type DeriveReply =
  | { kind: "progress"; share: number }
  | { kind: "done"; keys: BundleKeys }
  | { kind: "failed"; message: string };

export function parseDeriveRequest(data: unknown): DeriveRequest {
  if (
    isRecord(data) &&
    typeof data.passphrase === "string" &&
    typeof data.recoveryName === "string"
  ) {
    return { passphrase: data.passphrase, recoveryName: data.recoveryName };
  }
  throw new Error("Bundle worker: the request is not a passphrase and a name");
}

function keysOf(data: unknown): BundleKeys | null {
  if (!isRecord(data) || !isRecord(data.signing)) return null;
  const { locator, sealingKey } = data;
  const { secretKey, publicKey } = data.signing;
  return isHex256(locator) &&
    isHex256(sealingKey) &&
    isHex256(secretKey) &&
    isHex256(publicKey)
    ? { locator, sealingKey, signing: { secretKey, publicKey } }
    : null;
}

export function parseDeriveReply(data: unknown): DeriveReply {
  if (isRecord(data)) {
    if (data.kind === "progress" && typeof data.share === "number") {
      return { kind: "progress", share: data.share };
    }
    if (data.kind === "failed" && typeof data.message === "string") {
      return { kind: "failed", message: data.message };
    }
    const keys = data.kind === "done" ? keysOf(data.keys) : null;
    if (keys !== null) return { kind: "done", keys };
  }
  throw new Error("Bundle worker: a reply in an unknown shape");
}
