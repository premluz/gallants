// The audit log, export and overview on the device (ADR-028, decisions 7, 8, 12 and
// 14): a Steward reads who did what and to whom the Keep delivered it, never a payload;
// small counts are hidden; the export holds what the device reads in full plus the log.
// Everyone and everything here is invented.
import { EVENT, type KeyPair, withoutPayload } from "@gallants/protocol";
import {
  BRAN,
  CATO,
  CIRCLE,
  entityId,
  makeEvent,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { NOW } from "../account/testing/fakes.ts";
import { member, relay } from "../dispatch/testing/relay.ts";
import { DEED_WINDOW_MS, overviewOf } from "../store/overview.ts";

const HOUR = 3_600_000;

/** A Report's steps as headers: submitted at `at`, assessed `after` later. */
function report(name: string, at: number, after: number | null, by = BRAN) {
  const step = (type: string, lamport: number, createdAt: number) =>
    withoutPayload(
      makeEvent({
        type,
        by,
        entity: entityId(`report-${name}`),
        lamport,
        createdAt,
        fields: {},
      }),
    );
  const submitted = step(EVENT.reportSubmitted, 10, at);
  return after === null
    ? [submitted]
    : [submitted, step(EVENT.reportAssessed, 11, at + after)];
}

const headersBy = (by: KeyPair, count: number) =>
  Array.from({ length: count }, (_, i) =>
    report(`${by.publicKey}-${i}`, NOW - 10 * HOUR, (i + 1) * HOUR, by),
  ).flat();

test("a Steward reads the log with deliveries; a Gallant reads none", async () => {
  const steward = await member("Alda", ["steward"]);
  const gallant = await member("Bran", ["gallant"]);
  relay([steward, gallant]);
  const [submitted, assessed] = report("one", NOW - HOUR, HOUR / 2);
  if (submitted === undefined || assessed === undefined) throw new Error("no");
  const log = {
    headers: [submitted, assessed],
    deliveries: [{ event: assessed.id, persona: gallant.me, at: NOW }],
    syncedAt: NOW,
  };
  steward.auditLogs.set(CIRCLE, log);
  gallant.auditLogs.set(CIRCLE, log);
  const view = await steward.audit.view();
  expect(view.scopes).toMatchObject([{ scope: CIRCLE, syncedAt: NOW }]);
  expect(view.entries.map((e) => e.type)).toEqual([
    EVENT.reportAssessed,
    EVENT.reportSubmitted,
  ]);
  expect(view.entries[0]?.deliveredTo).toEqual([
    { persona: gallant.me, name: "Bran", at: NOW },
  ]);
  expect(await gallant.audit.view()).toEqual({
    scopes: [],
    entries: [],
    overviews: [],
  });
});

test("the overview hides small counts and times from fewer than 5", async () => {
  const steward = await member("Alda", ["steward"]);
  const few = headersBy(BRAN, 4);
  steward.auditLogs.set(CIRCLE, {
    headers: few,
    deliveries: [],
    syncedAt: NOW,
  });
  expect((await steward.audit.view()).overviews).toEqual([
    {
      scope: CIRCLE,
      reports: [{ state: EVENT.reportAssessed, count: "fewer_than_5" }],
      firstAssessment: "fewer_than_5",
      callsClosed: "fewer_than_5",
      gallantsWithDeed: "fewer_than_5",
    },
  ]);
  const many = [...few, ...headersBy(CATO, 2)];
  steward.auditLogs.set(CIRCLE, {
    headers: many,
    deliveries: [],
    syncedAt: NOW,
  });
  const [overview] = (await steward.audit.view()).overviews;
  expect(overview?.reports).toEqual([
    { state: EVENT.reportAssessed, count: 6 },
  ]);
  // Assessed after 1, 2, 3, 4, 1 and 2 hours: the median of six is 2 hours.
  expect(overview?.firstAssessment).toBe(2 * HOUR);
});

test("Gallants with a Deed count only the last 30 days, each once", () => {
  const deed = (gallant: string, recorded: number) => ({
    summons: "s",
    gallant,
    by: "m",
    recorded,
  });
  const recent = ["a", "b", "c", "d", "e"].map((g) => deed(g, NOW - 1));
  const deeds = [
    ...recent,
    deed("a", NOW - 2),
    deed("f", NOW - DEED_WINDOW_MS - 1),
  ];
  expect(overviewOf(CIRCLE, [], deeds, NOW).gallantsWithDeed).toBe(5);
});

test("the export holds events read in full, then headers not among them", async () => {
  const steward = await member("Alda", ["steward"]);
  const restricted = report("restricted", NOW, null);
  steward.auditLogs.set(CIRCLE, {
    headers: restricted,
    deliveries: [],
    syncedAt: NOW,
  });
  const rights = (await steward.audit.view()).scopes[0];
  if (rights === undefined) throw new Error("no audit rights");
  const lines = (await steward.audit.exportCircle(rights)).split("\n");
  const parsed = lines.map((line) => JSON.parse(line));
  expect(parsed.at(-1)).toMatchObject({ id: restricted[0]?.id, payload: null });
  expect(parsed.slice(0, -1).every((e) => e.payload !== null)).toBe(true);
  expect(parsed.length).toBeGreaterThan(1);
});
