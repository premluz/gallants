// TASK-047: what the Keep does with a Warden's steps of ADR-022, by role, and with a
// Report passed on to another Chapter.
import { EVENT, PERMISSIONS, type SignedEvent } from "@gallants/protocol";
import {
  callFields,
  DARA,
  entityId,
  makeEvent,
  reportFields,
} from "@gallants/protocol/testing";
import { openMemoryDriver } from "@gallants/store/wasm";
import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { Keep } from "./keep.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import { found } from "./testing/harness.ts";
import { closeAll, httpFixture } from "./testing/http-fixture.ts";
import { HOLDERS, type Holder, matrixSetup } from "./testing/matrix.ts";
import { ROOT } from "./testing/scenario.ts";
import { transferScenario } from "./testing/transfer-scenario.ts";

afterEach(closeAll);

const WARDEN = HOLDERS.find((holder) => holder.role === "warden");
const ORDER = "order";

/** One Report in review, for the step a holder then tries on it. */
function inReview(label: string, scope?: string): SignedEvent[] {
  if (WARDEN === undefined) throw new Error("the matrix has no Warden");
  const where = scope === undefined ? {} : { scope };
  const entity = entityId(`step-${label}`);
  const auth = scope === ORDER ? WARDEN.orderGrant : WARDEN.circleGrant;
  return [
    makeEvent({
      ...where,
      type: EVENT.reportSubmitted,
      by: DARA,
      entity,
      lamport: 10,
      fields: reportFields("Invented request"),
    }),
    makeEvent({
      ...where,
      type: EVENT.reportReviewStarted,
      by: WARDEN.keys,
      entity,
      lamport: 11,
      auth,
    }),
  ];
}

type Step = (h: Holder, report: string, call: string) => SignedEvent[];
const by = (h: Holder, type: string, entity: string, fields: object) =>
  makeEvent({
    type,
    by: h.keys,
    entity,
    lamport: 12,
    auth: h.circleGrant,
    fields: { ...fields },
  });
const opened = (h: Holder, report: string, call: string) =>
  by(h, EVENT.callOpened, call, { report, fields: callFields("Invented") });

const STEPS: Record<string, Step> = {
  [EVENT.reportAssessed]: (h, report) => [
    by(h, EVENT.reportAssessed, report, { fields: { urgency: "high" } }),
  ],
  [EVENT.reportQualified]: (h, report, call) => [
    by(h, EVENT.reportQualified, report, { call }),
  ],
  // A Call is taken only behind its qualification (ADR-024, decision 4).
  [EVENT.callOpened]: (h, report, call) => [
    by(h, EVENT.reportQualified, report, { call }),
    opened(h, report, call),
  ],
  [EVENT.reportTransferred]: (h, report, call) => [
    by(h, EVENT.reportTransferred, report, { to: h.keys.publicKey, as: call }),
  ],
};

let keep: Keep;
beforeAll(async () => {
  keep = await Keep.open(
    sqliteStorage(await openMemoryDriver()),
    ROOT.publicKey,
  );
  await found(keep);
  const outcomes = await keep.push(matrixSetup());
  expect(outcomes.filter((o) => o.status !== "accepted")).toEqual([]);
});

const cells = Object.keys(STEPS).flatMap((type) =>
  HOLDERS.map((holder) => ({ type, holder })),
);

describe("a Warden's step is taken from a Warden only (TEST-020, qualify_reports)", () => {
  test.each(cells)("$type by $holder.role", async ({ type, holder }) => {
    const label = `${type}-${holder.role}`;
    const setup = inReview(label);
    const report = setup[0]?.header.entity ?? "";
    const step = STEPS[type]?.(holder, report, entityId(`call-${label}`)) ?? [];
    const events = [...setup, ...step];
    const outcomes = await keep.push(
      events,
      new Set(events.map((event) => event.id)),
    );
    const decided = outcomes.at(-1);
    const isAllowed = PERMISSIONS.qualify_reports[holder.role] === "yes";
    expect(decided?.status).toBe(isAllowed ? "accepted" : "rejected");
    if (decided?.status === "rejected") {
      expect(decided.reason).toBe("unauthorized");
    }
  });
});

test("the Keep takes no Call whose qualification does not stand (ADR-024)", async () => {
  if (WARDEN === undefined) throw new Error("the matrix has no Warden");
  const setup = inReview("unqualified");
  const report = setup[0]?.header.entity ?? "";
  const named = entityId("call-named");
  const steps = [
    ...setup,
    opened(WARDEN, report, named),
    by(WARDEN, EVENT.reportQualified, report, { call: named }),
    opened(WARDEN, report, entityId("call-not-named")),
    opened(WARDEN, report, named),
  ];
  const outcomes = await keep.push(steps, new Set(steps.map((e) => e.id)));
  const told = outcomes
    .slice(setup.length)
    .map((o) => (o.status === "rejected" ? o.reason : o.status));
  // A refused Call is not kept, so it is taken once its qualification has arrived.
  expect(told).toEqual(["unqualified", "accepted", "unqualified", "accepted"]);
});

test("a merge is taken into a standing Report and refused without one", async () => {
  if (WARDEN === undefined) throw new Error("the matrix has no Warden");
  const into = inReview("merge-into");
  const repeat = inReview("merge-repeat");
  const target = into[0]?.header.entity ?? "";
  const entity = repeat[0]?.header.entity ?? "";
  const merge = (to: string) =>
    by(WARDEN, EVENT.reportMerged, entity, { into: to });
  const steps = [
    ...into,
    ...repeat,
    merge(entityId("never-reported")),
    merge(target),
  ];
  const outcomes = await keep.push(steps, new Set(steps.map((e) => e.id)));
  const told = outcomes
    .slice(into.length + repeat.length)
    .map((o) => (o.status === "rejected" ? o.reason : o.status));
  expect(told).toEqual(["no_target", "accepted"]);
});

test("the Keep takes no Call in the Order's scope (ADR-022, decision 9)", async () => {
  if (WARDEN === undefined) throw new Error("the matrix has no Warden");
  const setup = inReview("order-queue", ORDER);
  const report = setup[0]?.header.entity ?? "";
  const call = makeEvent({
    type: EVENT.callOpened,
    by: WARDEN.keys,
    entity: entityId("order-call"),
    lamport: 12,
    scope: ORDER,
    auth: WARDEN.orderGrant,
    fields: { report, fields: callFields("Invented") },
  });
  const events = [...setup, call];
  const outcomes = await keep.push(events, new Set(events.map((e) => e.id)));
  expect(outcomes.map((o) => o.status)).toEqual([
    "accepted",
    "accepted",
    "rejected",
  ]);
  expect(outcomes.at(-1)).toMatchObject({ reason: "not_a_circle" });
});

test("a passed-on Report is admitted once transferred, and its reporter follows it", async () => {
  const { transport } = await httpFixture(DARA, null);
  expect(
    await transferScenario({ url: transport.keep, port: () => 0 }),
  ).toEqual({ beforeTransfer: "stamp_required", served: 2 });
});
