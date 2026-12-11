// ADR-026, decisions 5, 7 and 8: edits by field, updates, endings and the exact place.
import { expect, test } from "vitest";
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import { reduceEvents } from "../reduce.ts";
import { ALDA, BRAN, CATO, DARA, ROOT } from "../testing/fixtures.ts";
import {
  answered,
  CIRCLE_LOG,
  gallantGrant,
  MUSTER,
  on,
  publishedMuster,
  publishedQuest,
  QUEST,
  STEWARD,
} from "../testing/questEvents.ts";

const reduce = (events: readonly SignedEvent[]) =>
  reduceEvents([...CIRCLE_LOG, ...events], ROOT.publicKey);
const AT_MUSTER = { entity: MUSTER };

test("each field's last edit in protocol order wins, by organizer or Steward", () => {
  const byOrganizer = on(EVENT.questEdited, BRAN, 4, {
    title: "Mend the gate",
  });
  const bySteward = on(
    EVENT.questEdited,
    ALDA,
    5,
    { capacity: 3, starts: 2_000 },
    { auth: STEWARD },
  );
  const byOther = on(EVENT.questEdited, DARA, 6, { title: "Not theirs" });
  const state = reduce([...publishedQuest(), bySteward, byOther, byOrganizer]);
  expect(state.quests.quests[QUEST]?.fields).toMatchObject({
    title: "Mend the gate",
    description: "Invented work on an invented green",
    capacity: 3,
    starts: 2_000,
  });
  expect(state.skipped[byOther.id]).toBe("unauthorized");
});

test("organizers post updates; a closed Quest takes no edits or joins", () => {
  const update = on(EVENT.questUpdate, BRAN, 4, { body: "Posts are in" });
  const byOther = on(EVENT.questUpdate, DARA, 4, { body: "Not an organizer" });
  const close = on(
    EVENT.questClosed,
    ALDA,
    5,
    { outcome: "Done" },
    { auth: STEWARD },
  );
  const late = on(
    EVENT.questJoined,
    DARA,
    6,
    { joined: true },
    { auth: gallantGrant(DARA) },
  );
  const edit = on(EVENT.questEdited, BRAN, 6, { title: "Too late" });
  const state = reduce([
    ...publishedQuest(),
    update,
    byOther,
    close,
    late,
    edit,
  ]);
  const quest = state.quests.quests[QUEST];
  expect(quest?.updates.map((item) => item.body)).toEqual(["Posts are in"]);
  expect(quest?.closed).toBe("Done");
  expect(quest?.places).toEqual([]);
  expect(state.skipped[byOther.id]).toBe("unauthorized");
  expect(state.skipped[late.id]).toBe("ended");
  expect(state.skipped[edit.id]).toBe("ended");
});

test("an unpublished Quest takes no joins; a Squire joins a published one", () => {
  const [proposal, publish] = publishedQuest();
  if (proposal === undefined || publish === undefined) throw new Error("none");
  const early = on(
    EVENT.questJoined,
    DARA,
    2,
    { joined: true },
    { auth: gallantGrant(DARA) },
  );
  const squire = on(EVENT.questJoined, CATO, 4, { joined: true });
  const state = reduce([proposal, early, publish, squire]);
  expect(state.skipped[early.id]).toBe("not_published");
  expect(state.quests.quests[QUEST]?.places).toEqual([CATO.publicKey]);
});

test("a Muster's place is kept for attendees; a cancelled Muster takes no answers", () => {
  const place = on(
    EVENT.musterPlaced,
    BRAN,
    4,
    { address: "1 Invented Lane", point: "u33dc0b1x" },
    { ...AT_MUSTER, visibility: "attendees" },
  );
  const wide = on(
    EVENT.musterPlaced,
    BRAN,
    5,
    { address: "2 Invented Lane", point: "u33dc0b1y" },
    { ...AT_MUSTER, visibility: "circle+members" },
  );
  const cancel = on(EVENT.musterCancelled, BRAN, 6, {}, AT_MUSTER);
  const late = answered(DARA, 7, "going");
  const state = reduce([...publishedMuster(), place, wide, cancel, late]);
  expect(state.quests.musters[MUSTER]).toMatchObject({
    cancelled: true,
    place: { address: "1 Invented Lane", visibility: "attendees" },
  });
  expect(state.skipped[wide.id]).toBe("wrong_visibility");
  expect(state.skipped[late.id]).toBe("ended");
});
