// TASK-073: restricted payloads are sealed at rest (ADR-031) and open only under a
// held key, on their own event.
import { EVENT } from "@gallants/protocol";
import {
  ALDA,
  BRAN,
  entityId,
  makeEvent,
  reportFields,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { payloadKeysFrom } from "./payloadKeys.ts";
import { isRestricted, openBody, sealBody, sealingKeyOf } from "./seal.ts";

const FIRST = "11".repeat(32);
const SECOND = "22".repeat(32);
const NEED = "Invented need on Lantern Row";
const keys = payloadKeysFrom(`${FIRST}\n`, "test");

const report = (label: string, visibility: string) =>
  JSON.stringify(
    makeEvent({
      type: EVENT.reportSubmitted,
      by: ALDA,
      entity: entityId(`seal-${label}`),
      lamport: 3,
      visibility,
      fields: { ...reportFields(NEED), reporter: BRAN.publicKey },
    }),
  );
const RESTRICTED = "role:warden+participants";

test("a visibility naming a role, participants or attendees is restricted", () => {
  for (const each of [RESTRICTED, "attendees", "circle+role:marshal"]) {
    expect(isRestricted(each)).toBe(true);
  }
  for (const each of ["circle", "order", "members", "public", undefined]) {
    expect(isRestricted(each)).toBe(false);
  }
});

test("a restricted payload is sealed, opens to the same bytes, and keeps its routing key", () => {
  const body = report("a", RESTRICTED);
  const sealed = sealBody(body, keys);
  expect(sealed).not.toContain(NEED);
  expect(JSON.parse(sealed).payload).toEqual({ reporter: BRAN.publicKey });
  expect(JSON.parse(sealed).header).toEqual(JSON.parse(body).header);
  expect(sealingKeyOf(sealed)).toBe(keys.current.id);
  expect(openBody(sealed, keys)).toBe(body);
  expect(sealBody(body, keys)).not.toBe(sealed);
});

test("a circle payload and an erased event are filed as they are", () => {
  const open = report("b", "circle");
  expect(sealBody(open, keys)).toBe(open);
  const erased = JSON.stringify({
    ...JSON.parse(report("c", RESTRICTED)),
    payload: null,
  });
  expect(sealBody(erased, keys)).toBe(erased);
  expect(openBody(erased, null)).toBe(erased);
});

test("a sealed payload does not open on another event, under another key, or with none", () => {
  const a = JSON.parse(sealBody(report("d", RESTRICTED), keys));
  const b = JSON.parse(sealBody(report("e", RESTRICTED), keys));
  const moved = JSON.stringify({ ...b, sealed: a.sealed });
  expect(() => openBody(moved, keys)).toThrow();
  const other = payloadKeysFrom(SECOND, "test");
  expect(() => openBody(JSON.stringify(a), other)).toThrow("not held");
  expect(() => openBody(JSON.stringify(a), null)).toThrow("not held");
});

test("an old key still opens after a new one is put first; a bad file is refused", () => {
  const sealed = sealBody(report("f", RESTRICTED), keys);
  const rotated = payloadKeysFrom(`${SECOND}\n${FIRST}\n`, "test");
  expect(openBody(sealed, rotated)).toBe(report("f", RESTRICTED));
  expect(sealingKeyOf(sealBody(report("f", RESTRICTED), rotated))).toBe(
    rotated.current.id,
  );
  expect(() => payloadKeysFrom("", "the key file")).toThrow("holds no key");
  expect(() => payloadKeysFrom("abc", "the key file")).toThrow("key 1");
});
