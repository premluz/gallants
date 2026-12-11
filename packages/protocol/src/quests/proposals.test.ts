// ADR-026, decisions 2 to 5: proposing, publishing, Order-wide listing and organizers.
import { expect, test } from "vitest";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import { reduceEvents } from "../reduce.ts";
import { ORDER_SCOPE } from "../reducers/skills.ts";
import { charter } from "../testing/circleEvents.ts";
import { ALDA, BRAN, CATO, DARA, ROOT } from "../testing/fixtures.ts";
import {
  CIRCLE_LOG,
  gallantGrant,
  MUSTER,
  musterFields,
  on,
  publishedQuest,
  QUEST,
  questFields,
  STEWARD,
} from "../testing/questEvents.ts";

const reduce = (events: readonly SignedEvent[]) =>
  reduceEvents([...CIRCLE_LOG, ...events], ROOT.publicKey);
const ORDER_WIDE = "circle+members";

test("a Gallant proposes; a Squire may not; a Steward publishes", () => {
  const byGallant = on(EVENT.questProposed, BRAN, 2, questFields(), {
    auth: gallantGrant(BRAN),
  });
  const bySquire = on(EVENT.musterProposed, CATO, 2, musterFields(), {
    entity: MUSTER,
  });
  const state = reduce([byGallant, bySquire]);
  expect(state.quests.quests[QUEST]).toMatchObject({
    published: false,
    organizers: [BRAN.publicKey],
    fields: { title: "Mend the Millbrook fences", starts: null },
  });
  expect(state.skipped[bySquire.id]).toBe("unauthorized");
  const published = reduce(publishedQuest());
  expect(published.quests.quests[QUEST]?.published).toBe(true);
});

test("only a Steward publishes, and only once", () => {
  const [proposal] = publishedQuest();
  if (proposal === undefined) throw new Error("no proposal");
  const byGallant = on(
    EVENT.questPublished,
    DARA,
    3,
    { order: false },
    {
      auth: gallantGrant(DARA),
    },
  );
  const again = on(
    EVENT.questPublished,
    ALDA,
    4,
    { order: true },
    {
      auth: STEWARD,
    },
  );
  const state = reduce([...publishedQuest(), byGallant, again]);
  expect(state.skipped[byGallant.id]).toBe("unauthorized");
  expect(state.skipped[again.id]).toBe("already_published");
});

test("listed Order-wide only when the organizer asked and a Steward agreed", () => {
  const asked = { visibility: ORDER_WIDE };
  const proposal = on(
    EVENT.questProposed,
    BRAN,
    2,
    questFields({ order: true }),
    {
      ...asked,
      auth: gallantGrant(BRAN),
    },
  );
  const publish = (order: boolean) =>
    on(EVENT.questPublished, ALDA, 3, { order }, { ...asked, auth: STEWARD });
  expect(reduce([proposal, publish(true)]).quests.quests[QUEST]?.listed).toBe(
    true,
  );
  expect(reduce([proposal, publish(false)]).quests.quests[QUEST]?.listed).toBe(
    false,
  );
});

test("an audience that does not match the proposal is refused", () => {
  const unasked = on(
    EVENT.questProposed,
    BRAN,
    2,
    questFields({ order: true }),
    {
      auth: gallantGrant(BRAN),
    },
  );
  const inOrder = on(EVENT.questProposed, BRAN, 2, questFields(), {
    scope: ORDER_SCOPE,
    entity: MUSTER,
  });
  const state = reduce([unasked, inOrder]);
  expect(state.skipped[unasked.id]).toBe("wrong_visibility");
  expect(state.skipped[inOrder.id]).toBe("wrong_scope");
});

test("with `quests_direct`, a proposal is published on arrival and never listed", () => {
  const direct = charter(ALDA, { quests_direct: "yes" }, 2, STEWARD);
  const proposal = on(
    EVENT.questProposed,
    BRAN,
    3,
    questFields({ order: true }),
    {
      visibility: ORDER_WIDE,
      auth: gallantGrant(BRAN),
    },
  );
  const list = on(
    EVENT.questPublished,
    ALDA,
    4,
    { order: true },
    {
      visibility: ORDER_WIDE,
      auth: STEWARD,
    },
  );
  const state = reduce([direct, proposal, list]);
  expect(state.quests.quests[QUEST]).toMatchObject({
    published: true,
    listed: false,
  });
  expect(state.skipped[list.id]).toBe("already_published");
});

test("an organizer's Muster under a published Quest is published with it", () => {
  const under = (by: typeof BRAN, entity: string) =>
    on(EVENT.musterProposed, by, 4, musterFields({ quest: QUEST }), {
      entity,
      auth: gallantGrant(by),
    });
  const other = "0f".repeat(16);
  const state = reduce([
    ...publishedQuest(),
    under(BRAN, MUSTER),
    under(DARA, other),
  ]);
  expect(state.quests.musters[MUSTER]).toMatchObject({
    published: true,
    quest: QUEST,
  });
  expect(state.quests.musters[other]?.published).toBe(false);
});

test("the proposer names and removes organizers, and stays one", () => {
  const name = (persona: string, added: boolean, lamport: number, by = BRAN) =>
    on(EVENT.questOrganizer, by, lamport, { persona, added });
  const byOther = name(CATO.publicKey, true, 5, DARA);
  const self = name(BRAN.publicKey, false, 6);
  const state = reduce([
    ...publishedQuest(),
    name(DARA.publicKey, true, 4),
    name(CATO.publicKey, true, 4),
    name(CATO.publicKey, false, 5),
    byOther,
    self,
  ]);
  expect(state.quests.quests[QUEST]?.organizers).toEqual([
    BRAN.publicKey,
    DARA.publicKey,
  ]);
  expect(state.skipped[byOther.id]).toBe("unauthorized");
  expect(state.skipped[self.id]).toBe("proposer");
});
