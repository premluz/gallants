// How many places of a Call one step may summon for (REQ-088, REQ-090): a Summons
// holds a place until it is declined or left unanswered. Everyone here is invented.
import { CIRCLE } from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { REPLY_WINDOW_MS, unfilledPlaces } from "./dispatchRules.ts";
import { chapter, NOW } from "./testing/chapterCall.ts";

test("a Summons holds a place until it is declined or its reply time passes", async () => {
  const { marshal, others, call, sync } = await chapter(["Alda", "Dara"]);
  const [alda, dara] = others;
  if (!alda || !dara) throw new Error("two Gallants");
  const read = async () => {
    const view = await marshal.view();
    const held = view.calls.find((c) => c.entity === call);
    if (held === undefined) throw new Error("the Marshal holds no Call");
    // The same Call as a Warden would have assessed it for three Gallants.
    const forThree = { ...held, fields: { ...held.fields, gallants: "3" } };
    return { view, held, forThree };
  };

  const before = await read();
  expect(unfilledPlaces(before.view, before.held, NOW)).toBe(1);
  expect(unfilledPlaces(before.view, before.forThree, NOW)).toBe(3);

  await marshal.dispatch.summon(CIRCLE, call, alda.me, null);
  await marshal.dispatch.summon(CIRCLE, call, dara.me, null);
  sync();
  const [asked] = await dara.dispatch.mine();
  if (asked === undefined) throw new Error("Dara holds no Summons");
  await dara.dispatch.decline(CIRCLE, asked.summons.entity);
  sync();

  // Alda's Summons waits for an answer and holds a place; Dara's is declined.
  const after = await read();
  expect(unfilledPlaces(after.view, after.held, NOW)).toBe(0);
  expect(unfilledPlaces(after.view, after.forThree, NOW)).toBe(2);
  // Past the reply time Alda's place is free again.
  const late = asked.summons.sent + REPLY_WINDOW_MS + 1;
  expect(unfilledPlaces(after.view, after.held, late)).toBe(1);
  expect(unfilledPlaces(after.view, after.forThree, late)).toBe(3);
});
