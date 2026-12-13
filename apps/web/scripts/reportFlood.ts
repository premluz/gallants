// The scripted flood of TEST-013: Reports sent to the Chapter as fast as a script can.
import { type Hex, type ReportForm, workStamp } from "@gallants/protocol";
import {
  submitVisitorReport,
  type VisitorDeps,
} from "../src/reports/visitorReports.ts";
import { ORDER_ROOT_KEY } from "./devOrder.ts";
import { chapterCell, SCOPE } from "./reportHarness.ts";

const ID_BYTES = 16;

function randomId(): Hex {
  const bytes = crypto.getRandomValues(new Uint8Array(ID_BYTES));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

/** A script in place of the form: real stamps, worked in this process. */
export function scriptDeps(keep: string): VisitorDeps {
  return {
    keep,
    order: ORDER_ROOT_KEY,
    now: Date.now,
    id: randomId,
    work: async ({ salt, eventId, bits }) => workStamp(salt, eventId, bits),
  };
}

/** A script sends `count` Reports as fast as it can; returns each outcome. */
export async function flood(keep: string, count: number): Promise<string[]> {
  const outcomes: string[] = [];
  for (let n = 0; n < count; n += 1) {
    const form: ReportForm = {
      subject: "self",
      craft: "shopping",
      description: `Invented flood ${n}`,
      place: `${n} Invented Lane`,
      cell: chapterCell(),
      when: "now",
      contact: `Invented contact ${n}`,
    };
    const sent = await submitVisitorReport(form, SCOPE, scriptDeps(keep));
    outcomes.push(sent.kind === "sent" ? "accepted" : sent.reason);
  }
  return outcomes;
}
