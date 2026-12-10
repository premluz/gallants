// ADR-022 in the reducers: assessments, the Call a qualification opens, merging, and
// a Report passed on with its reporter named.
import { expect, test } from "vitest";
import type { SignedEvent } from "../envelope.ts";
import { reduceEvents } from "../reduce.ts";
import { EVENT } from "../schemas.ts";
import { grantRole } from "../testing/circleEvents.ts";
import {
  ALDA,
  BRAN,
  CATO,
  callFields,
  DARA,
  EDDA,
  entityId,
  type KeyedSpec,
  makeEvent,
  qualified,
  ROOT,
  reportFields,
} from "../testing/fixtures.ts";
import { canRead, participantsOf, scopeReaders } from "../visibility.ts";
import { ORDER_SCOPE } from "./skills.ts";

const REPORT = entityId("q-report");
const OTHER = entityId("q-other");
const CALL = entityId("q-call");
const RIVAL_CALL = entityId("q-rival-call");
const bran = grantRole(ROOT, BRAN, "warden", 1);
const alda = grantRole(ROOT, ALDA, "warden", 1);
const cato = grantRole(ROOT, CATO, "marshal", 1);
const founding = [...qualified(BRAN, ALDA, CATO), bran, alda, cato];
const STEPS = "role:warden+participants";

const on = (entity: string) => (spec: KeyedSpec) =>
  makeEvent({ entity, ...spec });
const step = on(REPORT);
const submit = (entity: string, description: string, lamport = 2) =>
  on(entity)({
    type: EVENT.reportSubmitted,
    by: DARA,
    lamport,
    visibility: STEPS,
    fields: reportFields(description),
  });
const reviewOf = (entity: string, lamport = 3) =>
  on(entity)({
    type: EVENT.reportReviewStarted,
    by: BRAN,
    lamport,
    auth: bran,
    visibility: STEPS,
  });
const submitted = submit(REPORT, "Invented request");
const review = reviewOf(REPORT);
const assess = (lamport: number, fields: Record<string, string>, by = BRAN) =>
  step({
    type: EVENT.reportAssessed,
    by,
    lamport,
    auth: by === BRAN ? bran : alda,
    visibility: "role:warden",
    fields: { fields },
  });
const qualify = (lamport: number, call: string, by = BRAN) =>
  step({
    type: EVENT.reportQualified,
    by,
    lamport,
    auth: by === BRAN ? bran : alda,
    visibility: STEPS,
    fields: { call },
  });
const open = (lamport: number, call: string, by = BRAN, scope?: string) =>
  makeEvent({
    type: EVENT.callOpened,
    by,
    entity: call,
    lamport,
    auth: by === BRAN ? bran : alda,
    visibility: "role:warden+role:marshal",
    fields: { report: REPORT, fields: callFields("Invented request") },
    ...(scope === undefined ? {} : { scope }),
  });

const reduce = (...events: SignedEvent[]) =>
  reduceEvents([...founding, ...events], ROOT.publicKey);

test("an assessment is laid over the form, later values winning, and the state stays", () => {
  const first = assess(4, { urgency: "high", place: "6 Invented Lane" });
  const second = assess(5, { urgency: "low", note: "Called back" }, ALDA);
  const state = reduce(second, submitted, review, first);
  expect(state.reports[REPORT]?.status).toBe("in_review");
  expect(state.reportRecords[REPORT]?.fields).toMatchObject({
    description: "Invented request",
    place: "6 Invented Lane",
    urgency: "low",
    note: "Called back",
  });
  expect(state.reportRecords[REPORT]?.steps.map((s) => s.author)).toEqual([
    DARA.publicKey,
    BRAN.publicKey,
    BRAN.publicKey,
    ALDA.publicKey,
  ]);
  expect(state.skipped).toEqual({});
});

test("only a Warden assesses, and only in review", () => {
  const early = assess(3, { urgency: "high" });
  const stranger = step({
    type: EVENT.reportAssessed,
    by: EDDA,
    lamport: 4,
    fields: { fields: { urgency: "high" } },
  });
  const state = reduce(submitted, early, reviewOf(REPORT, 4), stranger);
  expect(state.skipped).toEqual({
    [early.id]: "superseded",
    [stranger.id]: "unauthorized",
  });
  expect(state.reportRecords[REPORT]?.fields.urgency).toBeUndefined();
});

test("a qualification opens the Call it names", () => {
  const state = reduce(submitted, review, qualify(4, CALL), open(4, CALL));
  expect(state.reports[REPORT]?.status).toBe("qualified");
  expect(state.reportRecords[REPORT]?.call).toBe(CALL);
  expect(state.calls[CALL]).toMatchObject({
    status: "open",
    creator: BRAN.publicKey,
    report: REPORT,
    removed: false,
  });
  expect(state.calls[CALL]?.fields.crafts).toBe("shopping");
  expect(state.skipped).toEqual({});
});

test("two Wardens qualifying at once leave one Call", () => {
  const mine = qualify(4, CALL);
  const theirs = qualify(4, RIVAL_CALL, ALDA);
  const calls = [open(5, CALL), open(5, RIVAL_CALL, ALDA)];
  const state = reduce(submitted, review, mine, theirs, ...calls);
  const won = mine.id < theirs.id ? CALL : RIVAL_CALL;
  expect(Object.keys(state.calls)).toEqual([won]);
  expect(state.reportRecords[REPORT]?.call).toBe(won);
  expect(Object.values(state.skipped).sort()).toEqual([
    "superseded",
    "unqualified",
  ]);
});

test("a Call without its qualification, or signed by another Warden, does not stand", () => {
  const alone = open(4, CALL);
  expect(reduce(submitted, review, alone).skipped[alone.id]).toBe(
    "unqualified",
  );
  const borrowed = open(5, CALL, ALDA);
  const state = reduce(submitted, review, qualify(4, CALL), borrowed);
  expect(state.calls).toEqual({});
  expect(state.skipped[borrowed.id]).toBe("superseded");
  const marshal = makeEvent({
    type: EVENT.callOpened,
    by: CATO,
    entity: CALL,
    lamport: 5,
    auth: cato,
    fields: { report: REPORT, fields: callFields("Invented request") },
  });
  expect(reduce(submitted, review, marshal).skipped[marshal.id]).toBe(
    "unauthorized",
  );
});

test("the Order's queue opens no Call (decision 9)", () => {
  const inOrder = { scope: ORDER_SCOPE };
  const warden = makeEvent({
    type: EVENT.roleGranted,
    by: ROOT,
    entity: entityId("order-warden"),
    lamport: 1,
    fields: { grantee: BRAN.publicKey, role: "warden" },
    ...inOrder,
  });
  const steps = [
    step({
      ...inOrder,
      type: EVENT.reportSubmitted,
      by: DARA,
      lamport: 2,
      fields: reportFields("Invented"),
    }),
    step({
      ...inOrder,
      type: EVENT.reportReviewStarted,
      by: BRAN,
      lamport: 3,
      auth: warden,
    }),
    step({
      ...inOrder,
      type: EVENT.reportQualified,
      by: BRAN,
      lamport: 4,
      auth: warden,
      fields: { call: CALL },
    }),
  ];
  const call = makeEvent({
    ...inOrder,
    type: EVENT.callOpened,
    by: BRAN,
    entity: CALL,
    lamport: 5,
    auth: warden,
    fields: { report: REPORT, fields: callFields("Invented") },
  });
  const state = reduceEvents([warden, ...steps, call], ROOT.publicKey);
  expect(state.reports[REPORT]?.status).toBe("qualified");
  expect(state.calls).toEqual({});
  expect(state.skipped[call.id]).toBe("not_a_circle");
});

const merge = (lamport: number, into: string) =>
  step({
    type: EVENT.reportMerged,
    by: BRAN,
    lamport,
    auth: bran,
    visibility: STEPS,
    fields: { into },
  });

test("a Report is merged only into another that still stands (decision 5)", () => {
  const other = submit(OTHER, "Invented request again");
  const good = merge(4, OTHER);
  const merged = reduce(submitted, review, other, good);
  expect(merged.reports[REPORT]?.status).toBe("merged");
  expect(merged.reportRecords[REPORT]?.into).toBe(OTHER);

  const intoItself = merge(4, REPORT);
  const intoNothing = merge(5, entityId("q-missing"));
  const gone = on(OTHER)({ type: EVENT.reportWithdrawn, by: DARA, lamport: 3 });
  const intoGone = merge(6, OTHER);
  const state = reduce(
    submitted,
    review,
    other,
    gone,
    intoItself,
    intoNothing,
    intoGone,
  );
  expect(state.reports[REPORT]?.status).toBe("in_review");
  expect(state.skipped).toEqual({
    [intoItself.id]: "no_target",
    [intoNothing.id]: "no_target",
    [intoGone.id]: "no_target",
  });
});

const transfer = step({
  type: EVENT.reportTransferred,
  by: BRAN,
  lamport: 4,
  auth: bran,
  visibility: STEPS,
  fields: { to: EDDA.publicKey, as: OTHER },
});
/** The copy a Warden writes in the receiving scope, naming Dara as the reporter. */
const copy = on(OTHER)({
  type: EVENT.reportSubmitted,
  by: BRAN,
  lamport: 2,
  visibility: STEPS,
  fields: {
    ...reportFields("Invented request"),
    origin: `circle:${ROOT.publicKey}#${REPORT}`,
    reporter: DARA.publicKey,
  },
});

test("a transfer ends the original and tells the reader where it went", () => {
  const late = assess(5, { urgency: "high" });
  const state = reduce(submitted, review, transfer, late);
  expect(state.reports[REPORT]?.status).toBe("transferred");
  expect(state.reportRecords[REPORT]?.moved).toEqual({
    to: EDDA.publicKey,
    as: OTHER,
  });
  expect(state.skipped[late.id]).toBe("superseded");
});

test("the reporter a copy names may add to it and withdraw it; no one else may", () => {
  const info = (by: typeof DARA, lamport: number) =>
    on(OTHER)({
      type: EVENT.reportInfoAdded,
      by,
      lamport,
      fields: { info: "The green door" },
    });
  const strangers = info(EDDA, 3);
  const reporters = info(DARA, 4);
  const withdrawn = on(OTHER)({
    type: EVENT.reportWithdrawn,
    by: DARA,
    lamport: 5,
  });
  const state = reduce(copy, strangers, reporters, withdrawn);
  expect(state.reports[OTHER]).toMatchObject({
    status: "withdrawn",
    creator: BRAN.publicKey,
    subject: DARA.publicKey,
  });
  expect(state.reportRecords[OTHER]).toMatchObject({
    reporter: DARA.publicKey,
    origin: `circle:${ROOT.publicKey}#${REPORT}`,
  });
  expect(state.skipped).toEqual({ [strangers.id]: "unauthorized" });
});

test("who reads what: the reporter no assessment or Call, a Marshal no Report step", () => {
  const scope = submitted.header.scope;
  const readers = scopeReaders(founding, scope, ROOT.publicKey);
  const assessed = assess(4, { sensitive: "yes" });
  const qualifiedStep = qualify(5, CALL);
  const call = open(5, CALL);
  const named = participantsOf([submitted, review, assessed, qualifiedStep]);
  const reads = (event: SignedEvent, who: typeof DARA) =>
    canRead(event, who.publicKey, readers, named);
  expect([assessed, call].map((e) => reads(e, DARA))).toEqual([false, false]);
  expect([submitted, qualifiedStep].map((e) => reads(e, DARA))).toEqual([
    true,
    true,
  ]);
  expect(
    [submitted, review, assessed, qualifiedStep].map((e) => reads(e, CATO)),
  ).toEqual([false, false, false, false]);
  expect(reads(call, CATO)).toBe(true);
  expect([assessed, call].map((e) => reads(e, ALDA))).toEqual([true, true]);
  // A named reporter reads the copy's steps as its creator would.
  expect(canRead(copy, DARA.publicKey, readers, participantsOf([copy]))).toBe(
    true,
  );
});
