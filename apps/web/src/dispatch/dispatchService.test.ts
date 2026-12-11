// TEST-016 and TEST-026 on devices (ADR-023): a Call from Summons to Deed, and three
// acceptances for one place. A relay hands each device only what it may read.
import { drawReportKey, type ReportForm } from "@gallants/protocol";
import { CIRCLE } from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { BUNDLED_CRAFT_LIST } from "../account/craftList.ts";
import { randomId } from "../account/profileEvent.ts";
import { feedbackEvent, submittedEvent } from "../reports/reportEvents.ts";
import { CELL } from "../reports/testing/chapterSeed.ts";
import { candidatesOf, regulatedIn } from "./candidates.ts";
import { REPLY_WINDOW_MS, shownAs } from "./dispatchRules.ts";
import { type Device, member, relay } from "./testing/relay.ts";

const NOW = 1_700_000_000_000;
const PLACE = "4 Invented Lane, Larkmere";
const FORM: ReportForm = {
  subject: "other",
  craft: "shopping",
  description: "A weekly shop for an invented neighbour",
  place: PLACE,
  cell: CELL,
  when: "now",
  contact: "Knock at the green door",
};
const fresh = { now: NOW, id: randomId };

/** A Visitor's Report qualified by the Warden; the Marshal's device holds its Call. */
async function chapter(gallants: readonly string[]) {
  const warden = await member("Bran", ["gallant", "warden"]);
  const marshal = await member("Cato", ["gallant", "marshal"]);
  const others = await Promise.all(gallants.map((alias) => member(alias)));
  const reporter = drawReportKey();
  const submitted = submittedEvent(reporter, CIRCLE, FORM, fresh);
  const devices = [warden, marshal, ...others];
  const extra = [submitted];
  const sync = () => relay(devices, extra);
  sync();
  const report = submitted.header.entity;
  await warden.intake.startReview(CIRCLE, report);
  const call = await warden.intake.qualify(CIRCLE, report);
  sync();
  const feedback = (helped: boolean) => {
    const place = { scope: CIRCLE, entity: report, lamport: 99 };
    extra.push(feedbackEvent(reporter, place, { helped, note: "" }, fresh));
  };
  return { marshal, others, call, sync, feedback };
}

async function own(device: Device) {
  const [mine] = await device.dispatch.mine();
  if (mine === undefined) throw new Error("the device holds no Summons");
  return mine.summons;
}

async function summonEach(
  marshal: Device,
  call: string,
  to: readonly Device[],
) {
  for (const gallant of to) {
    await marshal.dispatch.summon(CIRCLE, call, gallant.me);
  }
}

test("TEST-016: Summons to Deed, the address only after the confirmation", async () => {
  const names = ["Alda", "Dara", "Edda", "Fenn"];
  const { marshal, others, call, sync, feedback } = await chapter(names);
  const [alda, dara, edda, fenn] = others;
  if (!alda || !dara || !edda || !fenn) throw new Error("four Gallants");
  await summonEach(marshal, call, [alda, dara, edda]);
  sync();

  const asked = await own(alda);
  expect(asked.summary).toEqual({
    crafts: "shopping",
    cell: CELL,
    when: "now",
    urgency: "normal",
    sensitive: "no",
  });
  expect(asked.brief).toBeNull();
  expect((await alda.view()).calls).toEqual([]);
  await alda.dispatch.accept(CIRCLE, asked.entity, "07700 900123");
  await dara.dispatch.decline(CIRCLE, (await own(dara)).entity);
  sync();
  expect((await own(alda)).brief).toBeNull();

  expect(await marshal.dispatch.settle()).toBe(1);
  sync();
  expect((await own(alda)).brief).toMatchObject({ place: PLACE });
  expect(await own(alda)).toMatchObject({ status: "confirmed" });

  // Edda never answers: past the reply time the console shows it and proposes Fenn.
  const view = await marshal.view();
  const late = asked.sent + REPLY_WINDOW_MS + 1;
  const held = view.calls.find((c) => c.entity === call);
  if (held === undefined) throw new Error("the Marshal holds no Call");
  const shown = (who: Device) => {
    const summons = view.summonses.find((s) => s.subject === who.me);
    if (summons === undefined) throw new Error("no Summons for that Gallant");
    return shownAs(summons, held, late);
  };
  expect([alda, dara, edda].map(shown)).toEqual([
    "confirmed",
    "declined",
    "expired",
  ]);
  const regulated = regulatedIn(BUNDLED_CRAFT_LIST);
  const match = candidatesOf(view, held, regulated, late, []);
  const proposed = match.candidates.map((c) => c.entry.persona);
  expect(proposed).toContain(fenn.me);
  expect(proposed).not.toContain(edda.me);
  expect(proposed).not.toContain(alda.me);

  await marshal.dispatch.note(CIRCLE, asked.entity, "Ring twice");
  sync();
  await alda.dispatch.note(CIRCLE, asked.entity, "On my way");
  sync();
  for (const device of [marshal, alda]) {
    const thread = (await device.view()).summonses.find(
      (s) => s.entity === asked.entity,
    );
    expect(thread?.notes.map((note) => note.text)).toEqual([
      "Ring twice",
      "On my way",
    ]);
  }
  expect((await dara.view()).summonses.every((s) => s.notes.length === 0)).toBe(
    true,
  );

  await alda.dispatch.done(CIRCLE, asked.entity, "Shopping delivered");
  sync();
  expect(await marshal.dispatch.settle()).toBe(0);
  feedback(true);
  sync();
  expect(await marshal.dispatch.settle()).toBe(1);
  sync();
  // The Deed is the one public event: every member counts it, nobody reads the need.
  const roster = (await fenn.view()).roster;
  expect(roster.find((entry) => entry.persona === alda.me)?.deeds).toBe(1);
  expect((await fenn.view()).summonses).toEqual([]);

  await marshal.dispatch.close(CIRCLE, call, "done");
  expect((await marshal.view()).calls[0]).toMatchObject({
    isOpen: false,
    outcome: "done",
  });
});

test("TEST-026: three accept a Call needing one; every device shows the same", async () => {
  const { marshal, others, call, sync } = await chapter([
    "Alda",
    "Dara",
    "Edda",
  ]);
  await summonEach(marshal, call, others);
  sync();
  // Each accepts with no connection; the acceptances meet at the next sync.
  for (const gallant of others) {
    await gallant.dispatch.accept(CIRCLE, (await own(gallant)).entity, "");
  }
  sync();
  expect(await marshal.dispatch.settle()).toBe(3);
  sync();

  const view = await marshal.view();
  const held = view.calls.find((c) => c.entity === call);
  const atConsole = new Map(
    view.summonses.map((s) => [s.subject, shownAs(s, held, NOW)]),
  );
  const onDevices = new Map<string, string>();
  for (const gallant of others) {
    onDevices.set(gallant.me, shownAs(await own(gallant), undefined, NOW));
  }
  expect(onDevices).toEqual(atConsole);
  expect([...onDevices.values()].sort()).toEqual([
    "confirmed",
    "superseded",
    "superseded",
  ]);
  const first = view.summonses.find((s) => s.turn === 0);
  expect(onDevices.get(first?.subject ?? "")).toBe("confirmed");
  // Those released were never handed the address.
  for (const gallant of others) {
    const mine = await own(gallant);
    expect(mine.brief === null).toBe(mine.status !== "confirmed");
  }
  expect(await marshal.dispatch.settle()).toBe(0);
});
