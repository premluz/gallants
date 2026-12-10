import { isHex128, isHex256, type Stamp } from "@gallants/protocol";

export type StampRequest = { salt: string; eventId: string; bits: number };
export type StampReply =
  | { kind: "done"; stamp: Stamp }
  | { kind: "failed"; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function parseStampRequest(input: unknown): StampRequest {
  if (
    !isRecord(input) ||
    !isHex128(input.salt) ||
    !isHex256(input.eventId) ||
    typeof input.bits !== "number"
  ) {
    throw new Error("Stamp worker: malformed request");
  }
  return { salt: input.salt, eventId: input.eventId, bits: input.bits };
}

export function parseStampReply(input: unknown): StampReply {
  if (isRecord(input) && input.kind === "failed") {
    return { kind: "failed", message: String(input.message) };
  }
  const stamp = isRecord(input) && input.kind === "done" ? input.stamp : null;
  if (
    !isRecord(stamp) ||
    !isHex128(stamp.salt) ||
    typeof stamp.counter !== "number"
  ) {
    throw new Error("Stamp worker: malformed reply");
  }
  return {
    kind: "done",
    stamp: { salt: stamp.salt, counter: stamp.counter },
  };
}
