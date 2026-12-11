// TEST-020 on the Keep: one test per cell of SPEC-013's matrix, generated from the
// spec's own table (REQ-120), so a drift in packages/protocol fails here. The Keep
// accepts an action's event exactly when the cell says "yes", and serves a read exactly
// when the cell is not "no". The Seneschal column is the Keep administrator: it gets
// nothing in a Circle.
import {
  type Action,
  ORDER_SCOPE,
  PERMISSIONS,
  parseEvent,
} from "@gallants/protocol";
import { openMemoryDriver } from "@gallants/store/wasm";
import { beforeAll, describe, expect, test } from "vitest";
import { Keep } from "./keep.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import { found } from "./testing/harness.ts";
import {
  HOLDERS,
  matrixSetup,
  NOT_BUILT,
  CELLS as PLAIN_CELLS,
  probe,
  READS,
} from "./testing/matrix.ts";
import {
  CHRONICLE_CELLS,
  ORDER_READS,
  orderProbe,
} from "./testing/matrixChronicle.ts";
import {
  DISPATCH_CELLS,
  dispatchSetup,
  summonsTo,
} from "./testing/matrixDispatch.ts";
import { QUEST_CELLS, questSetup } from "./testing/matrixQuests.ts";
import { CIRCLE, ROOT } from "./testing/scenario.ts";
import { specAllowance, specMatrix } from "./testing/specMatrix.ts";

const CELLS = {
  ...PLAIN_CELLS,
  ...DISPATCH_CELLS,
  ...CHRONICLE_CELLS,
  ...QUEST_CELLS,
};
// Decided by who a Summons names and by the Call's sensitivity, in its own tests.
const NAMED: Action = "be_summoned";
const SPEC = specMatrix();
const ACTIONS = [...SPEC.keys()];
let keep: Keep;
// Reads are asked of a Keep no cell has written to: a holder who submitted a Report
// may pull the Circle for that Report alone (ADR-021, decision 7; intake.test.ts),
// which is not the reading of Circle content this table speaks of.
let readKeep: Keep;

async function openMatrixKeep(): Promise<Keep> {
  const opened = await Keep.open(
    sqliteStorage(await openMemoryDriver()),
    ROOT.publicKey,
  );
  await found(opened);
  const events = [
    ...matrixSetup(),
    ...dispatchSetup(),
    ...questSetup(),
    ...Object.values(READS).map((visibility) => probe(visibility)),
    orderProbe(),
  ];
  const outcomes = await opened.push(events);
  expect(outcomes.filter((o) => o.status !== "accepted")).toEqual([]);
  return opened;
}

beforeAll(async () => {
  keep = await openMatrixKeep();
  readKeep = await openMatrixKeep();
});

test("every action of the table is tested, or named as not built yet", () => {
  const covered = ACTIONS.filter(
    (action) =>
      CELLS[action] !== undefined ||
      READS[action] !== undefined ||
      ORDER_READS[action] !== undefined ||
      action === NAMED ||
      NOT_BUILT[action] !== undefined,
  );
  expect(covered).toEqual(ACTIONS);
  const waiting = ACTIONS.filter((action) => NOT_BUILT[action] !== undefined);
  for (const action of waiting) {
    expect(CELLS[action] ?? READS[action]).toBeUndefined();
  }
});

test("the protocol's table is the spec's table", () => {
  for (const action of ACTIONS) {
    for (const holder of HOLDERS) {
      expect(PERMISSIONS[action][holder.role]).toBe(
        specAllowance(SPEC, action, holder.role),
      );
    }
  }
});

const cells = (actions: Partial<Record<Action, unknown>>) =>
  ACTIONS.filter((action) => actions[action] !== undefined).flatMap((action) =>
    HOLDERS.map((holder) => ({ action, holder })),
  );

describe("the Keep refuses the event (TEST-020)", () => {
  test.each(cells(CELLS))(
    "$action by $holder.role",
    async ({ action, holder }) => {
      const cell = CELLS[action];
      if (cell === undefined) throw new Error(`no cell for ${action}`);
      // The table decides who may act; the admission gates for Reports from people
      // outside the Circle are tested in intake.test.ts, so every event is let past.
      const events = cell(holder);
      const outcomes = await keep.push(
        events,
        new Set(events.map((event) => event.id)),
      );
      const decided = outcomes.at(-1);
      const expected =
        specAllowance(SPEC, action, holder.role) === "yes"
          ? "accepted"
          : "rejected";
      expect(decided?.status).toBe(expected);
      if (decided?.status === "rejected") {
        expect(decided.reason).toBe("unauthorized");
      }
    },
  );
});

describe("the Keep refuses a Summons by who it names (TEST-020)", () => {
  const rows = [false, true].flatMap((isSensitive) =>
    HOLDERS.map((holder) => ({
      holder,
      isSensitive,
      call: isSensitive ? "sensitive" : "plain",
    })),
  );
  test.each(rows)(
    "$holder.role summoned to a $call Call",
    async ({ holder, isSensitive }) => {
      const allowance = specAllowance(SPEC, NAMED, holder.role);
      const isAllowed =
        allowance === "yes" ||
        (allowance === "non_sensitive_only" && !isSensitive);
      const [decided] = await keep.push([summonsTo(holder, isSensitive)]);
      expect(decided?.status).toBe(isAllowed ? "accepted" : "rejected");
      if (decided?.status === "rejected") {
        expect(decided.reason).toBe("not_summonable");
      }
    },
  );
});

describe("the Keep refuses the read, headers included (TEST-020)", () => {
  test.each(cells(READS))(
    "$action by $holder.role",
    async ({ action, holder }) => {
      const visibility = READS[action];
      if (visibility === undefined) throw new Error(`no read for ${action}`);
      const reader = holder.keys.publicKey;
      // "member" cells hold for these holders: every Circle role here joined.
      const isAdmitted = specAllowance(SPEC, action, holder.role) !== "no";
      const listed = (await readKeep.scopesFor(reader)).includes(CIRCLE);
      const page = await readKeep.pull(CIRCLE, null, reader);
      const ids = page.events.map((input) => parseEvent(input)?.id);
      const isServed = ids.includes(probe(visibility).id);
      if (action === "read_circle_content") expect(listed).toBe(isAdmitted);
      // Without a `hello` entry the server refuses the pull outright.
      expect(listed && isServed).toBe(isAdmitted);
    },
  );
});

describe("the Keep serves the Order's news to members of the Order (TEST-020)", () => {
  test.each(cells(ORDER_READS))(
    "$action by $holder.role",
    async ({ action, holder }) => {
      const reader = holder.keys.publicKey;
      const isAdmitted = specAllowance(SPEC, action, holder.role) !== "no";
      expect(await readKeep.scopesFor(reader)).toContain(ORDER_SCOPE);
      const page = await readKeep.pull(ORDER_SCOPE, null, reader);
      const ids = page.events.map((input) => parseEvent(input)?.id);
      expect(ids.includes(orderProbe().id)).toBe(isAdmitted);
    },
  );
});

describe("cells waiting for their feature", () => {
  for (const [action, feature] of Object.entries(NOT_BUILT)) {
    for (const holder of HOLDERS) {
      test.todo(`${action} by ${holder.role}: ${feature}`);
    }
  }
});
