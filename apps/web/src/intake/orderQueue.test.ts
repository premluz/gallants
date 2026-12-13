// The Order's queue as a Warden of the Order works it on their device, before any sync
// (ADR-022, decision 9). Everyone here is invented.
import {
  EVENT,
  generateRootSecret,
  ORDER_SCOPE,
  verifyEvent,
} from "@gallants/protocol";
import {
  CIRCLE,
  EDDA,
  entityId,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { service } from "../account/testing/fakes.ts";
import { circleCode } from "../circles/circleEvents.ts";
import { REPORT_STEP_VISIBILITY } from "../reports/reportEvents.ts";
import { SEED } from "../reports/testing/chapterSeed.ts";
import { NotAWarden } from "./intakeDesk.ts";
import { FORM } from "./testing/wardenDevice.ts";

/** A Visitor's Report for a place no Chapter covers, as the Order's scope holds it. */
const uncovered = (label: string, lamport: number) =>
  makeEvent({
    type: EVENT.reportSubmitted,
    by: EDDA,
    scope: ORDER_SCOPE,
    entity: entityId(label),
    lamport,
    visibility: REPORT_STEP_VISIBILITY,
    fields: { fields: FORM },
  });

/** A device with an account that joined no Circle; a Warden of the Order when asked. */
async function device(isWarden: boolean) {
  const made = service();
  await made.accounts.create(generateRootSecret());
  const account = await made.accounts.load();
  if (account === null) throw new Error("the device holds no account");
  const grant = makeEvent({
    type: EVENT.roleGranted,
    by: ROOT,
    scope: ORDER_SCOPE,
    entity: entityId("order-warden"),
    lamport: 5,
    fields: { grantee: account.named.key, role: "warden" },
  });
  made.events.push(...SEED, uncovered("first", 6), uncovered("second", 7));
  if (isWarden) made.events.push(grant);
  return { ...made, me: account.named.key, grant: grant.id };
}

test("only a Warden of the Order reads its queue or takes a step there", async () => {
  const stranger = await device(false);
  expect(await stranger.intake.orderQueue()).toEqual({
    rights: null,
    reports: [],
  });
  const before = stranger.events.length;
  await expect(
    stranger.intake.startReview(ORDER_SCOPE, entityId("first")),
  ).rejects.toThrow(NotAWarden);
  expect(stranger.events).toHaveLength(before);

  const warden = await device(true);
  const queue = await warden.intake.orderQueue();
  expect(queue.rights).toEqual({ persona: warden.me, grant: warden.grant });
  expect(queue.reports.map((r) => [r.entity, r.status, r.creator])).toEqual([
    [entityId("first"), "submitted", EDDA.publicKey],
    [entityId("second"), "submitted", EDDA.publicKey],
  ]);
});

test("a Warden of the Order asks, refers, rejects and passes a Report on to a Chapter", async () => {
  const warden = await device(true);
  const { intake } = warden;
  const [first, second] = [entityId("first"), entityId("second")];
  const statusOf = async (entity: string) =>
    (await intake.orderQueue()).reports.find((r) => r.entity === entity)
      ?.status;

  await intake.startReview(ORDER_SCOPE, first);
  await intake.ask(ORDER_SCOPE, first, "Which village?");
  expect(await statusOf(first)).toBe("needs_info");
  await intake.startReview(ORDER_SCOPE, second);
  await intake.reject(ORDER_SCOPE, second, "Outside what Gallants can do");
  expect(await statusOf(second)).toBe("rejected");

  // The reporter answers; the Report then belongs to the one recognized Chapter.
  warden.events.push(
    makeEvent({
      type: EVENT.reportInfoAdded,
      by: EDDA,
      scope: ORDER_SCOPE,
      entity: first,
      lamport: 20,
      visibility: REPORT_STEP_VISIBILITY,
      fields: { info: "Larkmere" },
    }),
  );
  await intake.passOn(
    ORDER_SCOPE,
    first,
    circleCode("chapter", ROOT.publicKey),
  );
  expect(await statusOf(first)).toBe("transferred");

  const mine = warden.events.filter((e) => e.header.author === warden.me);
  expect(mine.every((e) => verifyEvent(e).status === "valid")).toBe(true);
  const steps = mine.filter((e) => e.header.scope === ORDER_SCOPE);
  expect(steps.map((e) => e.header.type)).toEqual([
    EVENT.reportReviewStarted,
    EVENT.reportInfoRequested,
    EVENT.reportReviewStarted,
    EVENT.reportRejected,
    EVENT.reportTransferred,
  ]);
  // Every step cites the grant in the Order: the Warden joined nothing.
  expect(steps.every((e) => e.header.auth === warden.grant)).toBe(true);
  const copy = mine.find((e) => e.header.scope === CIRCLE);
  expect(copy?.header.type).toBe(EVENT.reportSubmitted);
  expect(copy?.payload).toMatchObject({
    origin: `${ORDER_SCOPE}#${first}`,
    reporter: EDDA.publicKey,
  });
  expect(warden.syncs).toEqual([]);
});
