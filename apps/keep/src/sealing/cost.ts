// What sealing costs a pull (ADR-031, consequences): seals and opens as many restricted
// Reports as the load script's Circle holds, in process. Usage: seal:cost [count].
import { randomBytes } from "node:crypto";
import { EVENT } from "@gallants/protocol";
import {
  DARA,
  entityId,
  makeEvent,
  reportFields,
} from "@gallants/protocol/testing";
import { payloadKeysFrom } from "./payloadKeys.ts";
import { openBody, sealBody } from "./seal.ts";

const DEFAULT_COUNT = 2_400;
const KEY_BYTES = 32;
const count = Number(process.argv[2] ?? DEFAULT_COUNT);
const keys = payloadKeysFrom(randomBytes(KEY_BYTES).toString("hex"), "cost");

function timed<T>(work: () => T): { ms: number; value: T } {
  const started = performance.now();
  const value = work();
  return { ms: Math.round((performance.now() - started) * 10) / 10, value };
}

const bodies = Array.from({ length: count }, (_, n) =>
  JSON.stringify(
    makeEvent({
      type: EVENT.reportSubmitted,
      by: DARA,
      entity: entityId(`cost-${n}`),
      lamport: n + 1,
      visibility: "role:warden+participants",
      fields: reportFields(`Invented request ${n}`),
    }),
  ),
);
const sealed = timed(() => bodies.map((body) => sealBody(body, keys)));
const opened = timed(() => sealed.value.map((body) => openBody(body, keys)));
if (opened.value.some((body, n) => body !== bodies[n])) {
  throw new Error("an opened body differs from the one that was sealed");
}
const bytes = (all: readonly string[]) =>
  Math.round(all.reduce((sum, body) => sum + body.length, 0) / all.length);
console.log(
  `SEAL-COST ${JSON.stringify({ count, sealMs: sealed.ms, openMs: opened.ms, plainBytes: bytes(bodies), sealedBytes: bytes(sealed.value) })}`,
);
