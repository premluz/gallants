import fc from "fast-check";
import { expect, test } from "vitest";
import { derivePersonaKeys } from "./crypto.ts";
import type { SignedEvent } from "./envelope.ts";
import { reduceEvents } from "./reduce.ts";
import { anyEvent } from "./testing/arbitraries.ts";
import { ALDA, entityId, makeEvent, ROOT } from "./testing/fixtures.ts";
import { verifyEvent } from "./verify.ts";

const OTHER_ID = "ab".repeat(32);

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
  header("scope", () => "order"),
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

test("TEST-001: a generated event verifies as signed", () => {
  fc.assert(
    fc.property(anyEvent, (event) => {
      expect(verifyEvent(structuredClone(event))).toEqual({
        status: "valid",
        event,
      });
    }),
  );
});

test("TEST-001: altering any header field, the payload, the id or the signature is rejected with a reason", () => {
  const seen = new Set<string>();
  fc.assert(
    fc.property(anyEvent, fc.constantFrom(...TAMPERS), (event, tamper) => {
      const verdict = verifyEvent(tamper.apply(event));
      expect(verdict.status, tamper.name).toBe("rejected");
      if (verdict.status === "rejected") seen.add(verdict.reason);
    }),
    { numRuns: 600 },
  );
  expect([...seen].sort()).toEqual([
    "bad_signature",
    "id_mismatch",
    "payload_hash_mismatch",
  ]);
});

test("TEST-001: an event with a missing, extra or ill-typed part is rejected as malformed", () => {
  const event = makeEvent({
    type: "report.submitted",
    by: ALDA,
    entity: entityId("r"),
    lamport: 1,
    fields: { summary: "A neighbour needs a lift" },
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
  for (const input of malformed) {
    expect(verifyEvent(input)).toEqual({
      status: "rejected",
      reason: "malformed_event",
    });
  }
});

test("a payload that breaks its schema is rejected even when correctly signed", () => {
  const event = makeEvent({
    type: "role.granted",
    by: ROOT,
    entity: entityId("g"),
    lamport: 1,
    fields: { grantee: ALDA.publicKey, role: "emperor" },
  });
  expect(verifyEvent(event)).toEqual({
    status: "rejected",
    reason: "schema_violation",
  });
});

test("REQ-022: unknown types and envelope versions are kept but never applied", () => {
  const future = makeEvent({
    type: "quest.proposed",
    by: ALDA,
    entity: entityId("q"),
    lamport: 1,
    fields: { title: "Repair the well" },
  });
  expect(verifyEvent(future)).toEqual({ status: "unknown", why: "event_type" });
  expect(reduceEvents([future], ROOT.publicKey).skipped).toEqual({
    [future.id]: "unknown_type",
  });
  const nextEnvelope = { ...future, header: { ...future.header, v: 2 } };
  expect(verifyEvent(nextEnvelope)).toEqual({
    status: "unknown",
    why: "envelope_version",
  });
});

test("ADR-003: one root secret gives two distinct, reproducible personas", () => {
  const first = derivePersonaKeys("33".repeat(32));
  expect(derivePersonaKeys("33".repeat(32))).toEqual(first);
  expect(first.named.publicKey).not.toBe(first.masked.publicKey);
  expect(derivePersonaKeys("34".repeat(32)).named).not.toEqual(first.named);
});
