// A Summons sent offline is on the Marshal's device at once and asks nobody until the
// device syncs (PRIN-002); the list says which ones wait. Everyone here is invented.
import { CIRCLE } from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { chapter } from "./testing/chapterCall.ts";

test("a Summons is marked until the Keep has every event of it", async () => {
  const { marshal, others, call, sync } = await chapter(["Alda", "Dara"]);
  const [alda, dara] = others;
  if (!alda || !dara) throw new Error("two Gallants");
  const marks = async () => {
    const { summonses } = await marshal.view();
    return Object.fromEntries(summonses.map((s) => [s.subject, s.isWaiting]));
  };

  marshal.accept();
  await marshal.dispatch.summon(CIRCLE, call, alda.me, null);
  expect(await marks()).toEqual({ [alda.me]: true });

  marshal.accept();
  await marshal.dispatch.summon(CIRCLE, call, dara.me, null);
  expect(await marks()).toEqual({ [alda.me]: false, [dara.me]: true });

  // What another device recorded is not this device's to send: Dara's answer
  // arrives, and the Summons still waits for the Marshal's own event.
  sync();
  const [asked] = await dara.dispatch.mine();
  if (asked === undefined) throw new Error("Dara holds no Summons");
  await dara.dispatch.decline(CIRCLE, asked.summons.entity);
  sync();
  expect(await marks()).toEqual({ [alda.me]: false, [dara.me]: true });

  marshal.accept();
  expect(await marks()).toEqual({ [alda.me]: false, [dara.me]: false });
});
