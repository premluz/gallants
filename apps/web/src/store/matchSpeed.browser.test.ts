// TEST-015 in a browser (REQ-085): a Chapter of 2,000 invented members held in the
// device's own store, and a Call needing two crafts ranked with explanations inside a
// second. Nothing here reaches a Keep, so the figure is the same with no connection.
import {
  cardEntity,
  derivePersonaKeys,
  EVENT,
  generateRootSecret,
  type KeyPair,
  membershipEntity,
  type SignedEvent,
} from "@gallants/protocol";
import {
  BRAN,
  CIRCLE,
  callFields,
  entityId,
  foundingGallant,
  makeEvent,
  ROOT,
  reportFields,
  seededRandom,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { BUNDLED_CRAFT_LIST } from "../account/craftList.ts";
import { candidatesOf, regulatedIn } from "../dispatch/candidates.ts";
import { CELL, SEED, warden } from "../reports/testing/chapterSeed.ts";
import { openStoreClient } from "./storeClient.ts";

const MEMBERS = 2000;
const BUDGET_MS = 1000;
const RUNS = 3;
const SEED_NUMBER = 23;
const SEEDING_TIMEOUT_MS = 300_000;
const ENOUGH_CANDIDATES = 100;
const SHARE = { driving: 0.5, gallant: 0.7 };
const LEVELS = ["learning", "capable", "expert"] as const;
const CALL = entityId("speed-call");
const REPORT = entityId("speed-report");
const NOW = Date.UTC(2026, 11, 11, 10);

/** A Report walked to an open Call that needs two crafts in the Chapter's cell. */
function call(): SignedEvent[] {
  const step = (type: string, lamport: number, fields = {}) =>
    makeEvent({
      type,
      by: BRAN,
      entity: REPORT,
      lamport,
      auth: warden,
      visibility: "role:warden+participants",
      fields,
    });
  const need = {
    ...callFields("Invented need"),
    crafts: "nursing driving",
    cell: CELL,
  };
  return [
    makeEvent({
      type: EVENT.reportSubmitted,
      by: BRAN,
      entity: REPORT,
      lamport: 2,
      visibility: "role:warden+participants",
      fields: reportFields("Invented need"),
    }),
    step(EVENT.reportReviewStarted, 3),
    step(EVENT.reportQualified, 4, { call: CALL }),
    makeEvent({
      type: EVENT.callOpened,
      by: BRAN,
      entity: CALL,
      lamport: 5,
      auth: warden,
      visibility: "role:warden+role:marshal",
      fields: { report: REPORT, fields: need },
    }),
  ];
}

/** One invented member: joined the open Chapter, shows a card, maybe a Gallant. */
function member(n: number, random: () => number): SignedEvent[] {
  const by: KeyPair = derivePersonaKeys(generateRootSecret()).named;
  const level = LEVELS[Math.floor(random() * LEVELS.length)] ?? "capable";
  const fields = {
    name: `Member ${String(n).padStart(4, "0")}`,
    area: CELL,
    "craft:nursing": level,
    ...(random() < SHARE.driving ? { "craft:driving": "capable" } : {}),
  };
  const events = [
    makeEvent({
      type: EVENT.membershipJoined,
      by,
      entity: membershipEntity(CIRCLE, by.publicKey),
      lamport: 2,
      fields: { visor: "named" },
    }),
    makeEvent({
      type: EVENT.profileSet,
      by,
      entity: cardEntity(CIRCLE, by.publicKey),
      lamport: 3,
      fields: { fields },
    }),
  ];
  return random() < SHARE.gallant
    ? [...events, foundingGallant(by, 3)]
    : events;
}

test(
  "TEST-015: 2,000 members in the device's store are matched inside a second",
  async () => {
    const random = seededRandom(SEED_NUMBER);
    const store = await openStoreClient({
      filename: `/match-speed-${crypto.randomUUID()}.sqlite3`,
      root: ROOT.publicKey,
    });
    const members = Array.from({ length: MEMBERS }, (_, n) =>
      member(n, random),
    );
    for (const event of [...SEED, ...call(), ...members.flat()]) {
      await store.record(event);
    }
    const regulated = regulatedIn(BUNDLED_CRAFT_LIST);
    const times: number[] = [];
    let ranked = 0;
    for (let run = 0; run <= RUNS; run += 1) {
      const started = performance.now();
      // As the console does it: read the Chapter from the store, then rank.
      const view = await store.circle(CIRCLE);
      const held = view.calls.find((c) => c.entity === CALL);
      if (held === undefined) throw new Error("the store holds no Call");
      const match = candidatesOf(view, held, regulated, NOW, []);
      times.push(performance.now() - started);
      ranked = match.candidates.length;
      expect(match.candidates.length + match.excluded.length).toBe(
        view.roster.length,
      );
      expect(match.candidates.every((c) => c.parts.length > 0)).toBe(true);
      expect(match.excluded.every((e) => e.reasons.length > 0)).toBe(true);
      // Nobody's nursing is confirmed here, so a sensitive Call finds nobody (REQ-067).
      const sensitive = { ...held.fields, sensitive: "yes" };
      const guarded = { ...held, fields: sensitive };
      expect(
        candidatesOf(view, guarded, regulated, NOW, []).candidates,
      ).toEqual([]);
    }
    const [cold, ...warm] = times;
    console.info(
      `2,000 members: first read and match ${cold?.toFixed(0)} ms, then at most ${Math.max(...warm).toFixed(0)} ms`,
    );
    expect(ranked).toBeGreaterThan(ENOUGH_CANDIDATES);
    expect(Math.max(...times)).toBeLessThan(BUDGET_MS);
    await store.close();
  },
  SEEDING_TIMEOUT_MS,
);
