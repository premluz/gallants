import { EVENT, membershipEntity, parseEvent } from "@gallants/protocol";
import {
  ALDA,
  BRAN,
  DARA,
  EDDA,
  entityId,
  makeEvent,
  reportFields,
  summonsFields,
} from "@gallants/protocol/testing";
import { openMemoryDriver } from "@gallants/store/wasm";
import { describe, expect, test } from "vitest";
import { Keep } from "./keep.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import { callBy } from "./testing/calls.ts";
import { found } from "./testing/harness.ts";
import {
  CIRCLE,
  member,
  ROOT,
  report,
  reviewByBran,
  roleHolders,
  steward,
  warden,
  wardenRevoked,
} from "./testing/scenario.ts";

/** Alda as a Marshal, who may send Summonses; the founding key's grant needs no vouches. */
const marshal = makeEvent({
  type: EVENT.roleGranted,
  by: ROOT,
  entity: entityId("grant-marshal"),
  lamport: 1,
  fields: { grantee: ALDA.publicKey, role: "marshal" },
});

async function openKeep(): Promise<Keep> {
  return Keep.open(sqliteStorage(await openMemoryDriver()), ROOT.publicKey);
}

const statuses = async (keep: Keep, events: Parameters<Keep["push"]>[0]) =>
  (await keep.push(events)).map((o) => ("reason" in o ? o.reason : o.status));

async function idsFor(keep: Keep, reader: typeof DARA) {
  const page = await keep.pull(CIRCLE, null, reader.publicKey);
  return {
    cursor: page.cursor,
    ids: page.events.map((input) => parseEvent(input)?.id),
  };
}

const CALL = entityId("call-shared");

function shared(label: string, visibility: string, fields = {}) {
  return makeEvent({
    type: EVENT.summonsSent,
    by: ALDA,
    entity: entityId(label),
    lamport: 6,
    auth: marshal,
    visibility,
    fields: {
      ...summonsFields(CALL, DARA.publicKey),
      ...fields,
    },
  });
}

describe("TASK-040: the Keep holds Circles (ADR-020)", () => {
  test("an unrecognized Circle is refused until a Seneschal recognizes it", async () => {
    const keep = await openKeep();
    const early = report("before-recognition", 1);
    expect(await statuses(keep, [early])).toEqual(["unrecognized"]);
    await found(keep);
    expect(await statuses(keep, [early])).toEqual(["accepted"]);
    const elsewhere = makeEvent({
      type: EVENT.reportSubmitted,
      by: DARA,
      entity: entityId("elsewhere"),
      lamport: 1,
      scope: `circle:${ALDA.publicKey}`,
      fields: reportFields("Invented request elsewhere"),
    });
    expect(await statuses(keep, [elsewhere])).toEqual(["unrecognized"]);
  });

  test("a revoked Warden's next change is refused at once (decision 10)", async () => {
    const keep = await openKeep();
    await found(keep);
    const request = report("revoked-review", 3);
    await keep.push([...roleHolders, steward, warden, request, wardenRevoked]);
    expect(await statuses(keep, [reviewByBran(request, 5)])).toEqual([
      "unauthorized",
    ]);
  });

  test("a reader gets what its membership and roles admit, headers included", async () => {
    const keep = await openKeep();
    await found(keep);
    // Bran is a Warden whose join came before the open door, so he only asked to join.
    await keep.push([
      ...roleHolders,
      steward,
      warden,
      marshal,
      member(EDDA, 3),
      ...callBy({ keys: BRAN, grant: warden }, CALL),
    ]);
    const forWardens = shared("for-wardens", "role:warden");
    const forDara = shared("for-dara", "participants");
    const forMembers = shared("for-members", "circle");
    const sent = [forWardens, forDara, forMembers];
    expect(await statuses(keep, sent)).toEqual(sent.map(() => "accepted"));
    const seen = async (reader: typeof DARA) => {
      const { ids } = await idsFor(keep, reader);
      return sent.filter((event) => ids.includes(event.id));
    };

    expect(await seen(DARA)).toEqual([forDara, forMembers]);
    expect(await seen(EDDA)).toEqual([forMembers]);
    expect(await seen(BRAN)).toEqual([forWardens]);
    // The cursor moves past what is hidden, so the next page starts after it.
    expect((await idsFor(keep, EDDA)).cursor).toBe(
      (await idsFor(keep, DARA)).cursor,
    );
  });

  test("hello lists a Circle only while the persona is a member", async () => {
    const keep = await openKeep();
    await found(keep);
    expect(await keep.scopesFor(DARA.publicKey)).toContain(CIRCLE);
    const left = makeEvent({
      type: EVENT.membershipLeft,
      by: DARA,
      entity: membershipEntity(CIRCLE, DARA.publicKey),
      lamport: 3,
    });
    expect(await statuses(keep, [left])).toEqual(["accepted"]);
    expect(await keep.scopesFor(DARA.publicKey)).not.toContain(CIRCLE);
  });
});
