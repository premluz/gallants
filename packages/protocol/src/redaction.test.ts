import { expect, test } from "vitest";
import { honorRedactions } from "./redaction.ts";
import { reduceEvents } from "./reduce.ts";
import { EVENT } from "./schemas.ts";
import {
  DARA,
  EDDA,
  entityId,
  makeEvent,
  personaScope,
  ROOT,
  reportFields,
} from "./testing/fixtures.ts";
import { strippedEventsVerify } from "./testing/properties-signing.ts";
import { verifyEvent } from "./verify.ts";

const SECRET_TEXT = "Marek at 12 Mill Lane cannot leave his flat";
const REPORT = entityId("report");

const report = makeEvent({
  type: EVENT.reportSubmitted,
  by: DARA,
  entity: REPORT,
  lamport: 1,
  fields: reportFields(SECRET_TEXT),
});

function redactionBy(author: typeof DARA) {
  return makeEvent({
    type: EVENT.redacted,
    by: author,
    entity: entityId("redaction"),
    lamport: 2,
    fields: { target: report.id, reason: "erasure request" },
  });
}

test("TEST-002: any event still verifies after its payload is removed", () => {
  strippedEventsVerify();
});

test("TEST-002: a redaction removes the payload bytes and reducers report 'removed'", () => {
  const log = honorRedactions([report, redactionBy(DARA)]);
  expect(JSON.stringify(log)).not.toContain(SECRET_TEXT);
  expect(log.every((event) => verifyEvent(event).status === "valid")).toBe(
    true,
  );

  const state = reduceEvents([report, redactionBy(DARA)], ROOT.publicKey);
  expect(state.reports[REPORT]).toEqual({
    status: "submitted",
    creator: DARA.publicKey,
    subject: null,
    removed: true,
  });
  expect(state.skipped).toEqual({});
});

test("only the author's redaction is honored", () => {
  const log = honorRedactions([report, redactionBy(EDDA)]);
  expect(JSON.stringify(log)).toContain(SECRET_TEXT);
  const state = reduceEvents([report, redactionBy(EDDA)], ROOT.publicKey);
  expect(state.reports[REPORT]?.removed).toBe(false);
});

test("a profile is 'removed' once every event that wrote it is redacted", () => {
  const profile = makeEvent({
    type: EVENT.profileSet,
    by: DARA,
    entity: entityId("profile"),
    lamport: 1,
    scope: personaScope(DARA),
    fields: { fields: { alias: "Dara" } },
  });
  const erase = makeEvent({
    type: EVENT.redacted,
    by: DARA,
    entity: entityId("redaction"),
    lamport: 2,
    scope: personaScope(DARA),
    fields: { target: profile.id, reason: "leaving" },
  });
  const state = reduceEvents([erase, profile], ROOT.publicKey);
  expect(state.profiles[DARA.publicKey]).toEqual({ fields: {}, removed: true });
});
