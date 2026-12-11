// A seeded Chapter with a Call open on its Marshal's device, for the dispatch tests.
import { drawReportKey, type ReportForm } from "@gallants/protocol";
import { CIRCLE } from "@gallants/protocol/testing";
import { randomId } from "../../account/profileEvent.ts";
import { feedbackEvent, submittedEvent } from "../../reports/reportEvents.ts";
import { CELL } from "../../reports/testing/chapterSeed.ts";
import { member, relay } from "./relay.ts";

export const NOW = 1_700_000_000_000;
export const PLACE = "4 Invented Lane, Larkmere";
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
export async function chapter(gallants: readonly string[]) {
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
