import { expect, test } from "vitest";
import { derivePersonaKeys } from "./crypto.ts";
import { reduceEvents } from "./reduce.ts";
import { ALDA, entityId, makeEvent, ROOT } from "./testing/fixtures.ts";
import {
  generatedEventsVerify,
  malformedEventsRejected,
  tamperedEventsRejected,
} from "./testing/properties-signing.ts";
import { verifyEvent } from "./verify.ts";

test("TEST-001: a generated event verifies as signed", () => {
  generatedEventsVerify();
});

test("TEST-001: altering any header field, the payload, the id or the signature is rejected with a reason", () => {
  tamperedEventsRejected();
});

test("TEST-001: an event with a missing, extra or ill-typed part is rejected as malformed", () => {
  malformedEventsRejected();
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
    type: "future.event",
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

test("a visibility may join audiences with +, and only whole audiences (ADR-021)", () => {
  const withVisibility = (visibility: string) =>
    verifyEvent(
      makeEvent({
        type: "report.withdrawn",
        by: ALDA,
        entity: entityId("v"),
        lamport: 1,
        visibility,
      }),
    ).status;
  expect(withVisibility("role:warden+participants")).toBe("valid");
  expect(withVisibility("circle+role:steward+participants")).toBe("valid");
  expect(withVisibility("members")).toBe("valid");
  expect(withVisibility("attendees")).toBe("valid");
  for (const broken of ["role:warden+", "+circle", "circle+friends", "a b"]) {
    expect(withVisibility(broken)).toBe("rejected");
  }
});
