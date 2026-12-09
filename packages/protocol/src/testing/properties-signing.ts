import fc from "fast-check";
import { canonicalize } from "../canonical.ts";
import type { SignedEvent } from "../envelope.ts";
import { withoutPayload } from "../redaction.ts";
import { verifyEvent } from "../verify.ts";
import { anyEvent } from "./arbitraries.ts";
import {
  ALDA,
  CIRCLE,
  entityId,
  makeEvent,
  ROOT,
  reportFields,
} from "./fixtures.ts";

/**
 * TEST-001 and TEST-002 as plain functions that throw on the first failure, so Vitest
 * and the phone page (DOC-016) run the same checks. Each returns how many cases it ran.
 */
const OTHER_ID = "ab".repeat(32);
const TAMPER_RUNS = 600;
const DEFAULT_RUNS = 100;
const TAMPER_REASONS = [
  "bad_signature",
  "id_mismatch",
  "payload_hash_mismatch",
];

export function ensure(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

function flipFirst(hex: string): string {
  return (hex.startsWith("0") ? "1" : "0") + hex.slice(1);
}

type Tamper = { name: string; apply: (event: SignedEvent) => unknown };

function header(name: string, change: (event: SignedEvent) => unknown): Tamper {
  return {
    name: `header.${name}`,
    apply: (event) => ({
      ...event,
      header: { ...event.header, [name]: change(event) },
    }),
  };
}

const TAMPERS: readonly Tamper[] = [
  header("type", (e) => `${e.header.type}_x`),
  // Generated events may already be in the Order's scope; the change must be real.
  header("scope", (e) => (e.header.scope === "order" ? CIRCLE : "order")),
  header("entity", (e) => flipFirst(e.header.entity)),
  header("author", (e) =>
    e.header.author === ALDA.publicKey ? ROOT.publicKey : ALDA.publicKey,
  ),
  header("auth", (e) => (e.header.auth === null ? OTHER_ID : null)),
  header("lamport", (e) => e.header.lamport + 1),
  header("parents", (e) => [...e.header.parents, OTHER_ID]),
  header("created_at", (e) => e.header.created_at + 1),
  header("visibility", (e) =>
    e.header.visibility === "public" ? "order" : "public",
  ),
  header("payload_hash", (e) => flipFirst(e.header.payload_hash)),
  header("payload_enc", () => "scope-key-v1"),
  { name: "id", apply: (e) => ({ ...e, id: flipFirst(e.id) }) },
  { name: "sig", apply: (e) => ({ ...e, sig: flipFirst(e.sig) }) },
  {
    name: "payload.salt",
    apply: (e) => ({ ...e, payload: { ...e.payload, salt: "00".repeat(16) } }),
  },
  {
    name: "payload.extra",
    apply: (e) => ({ ...e, payload: { ...e.payload, extra: "x" } }),
  },
];

/** Verifies a copy, so a verifier that keeps a reference to its input is caught. */
function verifiesAsItself(event: SignedEvent): void {
  const verdict = verifyEvent(structuredClone(event));
  ensure(verdict.status === "valid", `expected valid, got ${verdict.status}`);
  if (verdict.status === "valid") {
    ensure(
      canonicalize(verdict.event) === canonicalize(event),
      "the verified event differs from the input",
    );
  }
}

/** TEST-001: a generated event verifies as signed. */
export function generatedEventsVerify(): number {
  fc.assert(fc.property(anyEvent, verifiesAsItself), {
    numRuns: DEFAULT_RUNS,
  });
  return DEFAULT_RUNS;
}

/** TEST-001: altering any header field, the payload, the id or the signature is rejected. */
export function tamperedEventsRejected(): number {
  const seen = new Set<string>();
  fc.assert(
    fc.property(anyEvent, fc.constantFrom(...TAMPERS), (event, tamper) => {
      const verdict = verifyEvent(tamper.apply(event));
      ensure(verdict.status === "rejected", `${tamper.name} was not rejected`);
      if (verdict.status === "rejected") seen.add(verdict.reason);
    }),
    { numRuns: TAMPER_RUNS },
  );
  const reasons = [...seen].sort().join(",");
  ensure(
    reasons === TAMPER_REASONS.join(","),
    `tampering gave the reasons ${reasons}`,
  );
  return TAMPER_RUNS;
}

/** TEST-001: an event with a missing, extra or ill-typed part is rejected as malformed. */
export function malformedEventsRejected(): number {
  const event = makeEvent({
    type: "report.submitted",
    by: ALDA,
    entity: entityId("r"),
    lamport: 1,
    fields: reportFields("A neighbour needs a lift"),
  });
  const { sig: _sig, ...unsigned } = event;
  const { lamport: _lamport, ...shortHeader } = event.header;
  const malformed: unknown[] = [
    null,
    unsigned,
    { ...event, extra: 1 },
    { ...event, header: shortHeader },
    { ...event, header: { ...event.header, lamport: -1 } },
    { ...event, header: { ...event.header, scope: "elsewhere" } },
    { ...event, payload: { ...event.payload, weight: 1.5 } },
    { ...event, sig: event.sig.toUpperCase() },
  ];
  malformed.forEach((input, n) => {
    const verdict = verifyEvent(input);
    ensure(
      verdict.status === "rejected" && verdict.reason === "malformed_event",
      `malformed case ${n} gave ${JSON.stringify(verdict)}`,
    );
  });
  return malformed.length;
}

/** TEST-002: any event still verifies after its payload is removed. */
export function strippedEventsVerify(): number {
  fc.assert(
    fc.property(anyEvent, (event) => {
      const stored = withoutPayload(event);
      verifiesAsItself(stored);
      ensure(
        !JSON.stringify(stored).includes(String(event.payload?.salt)),
        "the salt survived payload removal",
      );
    }),
    { numRuns: DEFAULT_RUNS },
  );
  return DEFAULT_RUNS;
}
