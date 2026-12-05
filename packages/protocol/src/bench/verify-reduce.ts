import { hexToBytes } from "@noble/hashes/utils.js";
import type { SignedEvent } from "../envelope.ts";
import { reduceEvents } from "../reduce.ts";
import { ROOT } from "../testing/fixtures.ts";
import { verifyEvent } from "../verify.ts";
import { benchEvents } from "./events.ts";

const EVENT_COUNT = 10_000;
const BUDGET_MS = 5_000;

function timed<T>(work: () => T): { result: T; ms: number } {
  const start = performance.now();
  const result = work();
  return { result, ms: Math.round(performance.now() - start) };
}

// Signature checks only, by the platform's own Ed25519: the reference point for the
// recovery path in EXP-003, not a replacement for verifyEvent.
async function platformSignatureMs(
  events: readonly SignedEvent[],
): Promise<number> {
  const start = performance.now();
  for (const event of events) {
    const key = await crypto.subtle.importKey(
      "raw",
      hexToBytes(event.header.author),
      "Ed25519",
      false,
      ["verify"],
    );
    const ok = await crypto.subtle.verify(
      "Ed25519",
      key,
      hexToBytes(event.sig),
      hexToBytes(event.id),
    );
    if (!ok) throw new Error(`platform Ed25519 rejected event ${event.id}`);
  }
  return Math.round(performance.now() - start);
}

const built = timed(() => benchEvents(EVENT_COUNT));
const events = built.result;
const verified = timed(() =>
  events.filter((e) => verifyEvent(e).status === "valid"),
);
const reduced = timed(() => reduceEvents(events, ROOT.publicKey));

if (verified.result.length !== events.length) {
  throw new Error(
    `only ${verified.result.length} of ${events.length} events verified`,
  );
}

console.log(
  JSON.stringify({
    events: events.length,
    sign_ms: built.ms,
    verify_ms: verified.ms,
    reduce_ms: reduced.ms,
    verify_and_reduce_ms: verified.ms + reduced.ms,
    budget_ms: BUDGET_MS,
    platform_signature_only_ms: await platformSignatureMs(events),
    reports: Object.keys(reduced.result.reports).length,
    qualified: Object.values(reduced.result.reports).filter(
      (report) => report.status === "qualified",
    ).length,
    skipped: Object.keys(reduced.result.skipped).length,
  }),
);
