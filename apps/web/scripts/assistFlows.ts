// TASK-055's evidence in browsers against a Keep (ADR-023, decision 15): a Steward
// founds a Fellowship and agrees to assist the Chapter; the Chapter's Marshal is lent
// its roster, summons the Steward, who answers from outside the Chapter and reads the
// address once confirmed; ending the agreement takes the roster away.
import { foundingKeyOf } from "@gallants/protocol";
import type { Browser, Page } from "playwright";
import { circleCode } from "../src/circles/circleEvents.ts";
import { device, syncUntil } from "./circleFlows.ts";
import { recognize } from "./circleHarness.ts";
import { nameCoat } from "./coatFlows.ts";
import { openMemberCallFor } from "./dispatchHarness.ts";
import {
  ADDRESS,
  type At,
  button,
  candidate,
  helperCoat,
  list,
  type Member,
  sent,
  toCall,
} from "./dispatchPages.ts";
import { syncOnce } from "./memberReportFlows.ts";
import { SCOPE } from "./reportHarness.ts";
import { openChapter } from "./rosterFlows.ts";
import { scanOpenPage } from "./screenScans.ts";

// Invented, like every name in the fixtures.
const STEWARD = "Odo Farrow";
const FELLOWSHIP = "Fellowship of the Lantern";
const NEED = "A third invented errand, for a Fellowship's helper";
const LENT = "Include members of assisting Fellowships";
const FROM_OUTSIDE = "From a Chapter your Fellowship assists";
const reached = (count: number) =>
  `${count} assisting Fellowships have reached this device.`;

type Options = { viewport: { width: number; height: number }; tags: string[] };

function chapterCode(): string {
  const key = foundingKeyOf(SCOPE);
  if (key === null) throw new Error("the Chapter has no founding key");
  return circleCode("chapter", key);
}

/** The Steward founds the Fellowship in the browser; Alda recognizes it by script. */
async function found(page: Page, keep: string) {
  await nameCoat(page, STEWARD, helperCoat());
  await page.getByRole("radio", { name: "Fellowship", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Name", exact: true })
    .fill(FELLOWSHIP);
  await button(page, "Found the Circle").click();
  await page.getByRole("listitem").filter({ hasText: FELLOWSHIP }).click();
  const code = await page
    .getByRole("textbox", { name: "Recognition code" })
    .inputValue();
  await recognize(keep, code);
  const assisting = page.getByRole("heading", { name: "Assisting Chapters" });
  await syncUntil(page, assisting);
}

async function agree(page: Page) {
  await page
    .getByRole("textbox", { name: "Chapter's Circle code" })
    .fill(chapterCode());
  await button(page, "Agree to assist").click();
  await list(page, "Chapters this Fellowship assists").first().waitFor();
  const scans = await scanOpenPage(page, "assist");
  await syncOnce(page);
  return scans;
}

/** The Marshal includes the lent roster and summons the Fellowship's Steward. */
async function summon(marshal: Page, at: At) {
  await openChapter(marshal);
  await syncUntil(marshal, marshal.getByText(reached(1), { exact: true }));
  await openMemberCallFor(at.keep, at.warden, NEED);
  await syncOnce(marshal);
  await toCall(marshal, NEED);
  const before = await candidate(marshal, STEWARD).count();
  await marshal.getByRole("switch", { name: LENT, exact: true }).click();
  const lent = candidate(marshal, STEWARD).filter({
    hasText: "from an assisting Fellowship",
  });
  await lent.waitFor();
  const scans = await scanOpenPage(marshal, "dispatch-lent");
  await button(marshal, `Summon ${STEWARD}`).click();
  await sent(marshal, STEWARD).waitFor();
  await syncOnce(marshal);
  return { listedBeforeIncluding: before, scans };
}

/** The Steward answers in a Chapter they never joined, then reads the address. */
async function answer(steward: Page, marshal: Page) {
  await steward
    .getByRole("tab", { name: "Calls for Aid", exact: true })
    .click();
  await syncUntil(steward, steward.getByText(FROM_OUTSIDE, { exact: true }));
  await button(steward, "Accept").click();
  await steward.getByText("Accepted, waiting for a Marshal's device").waitFor();
  const addressBeforeConfirmation = await steward.getByText(ADDRESS).count();
  await syncOnce(steward);
  await syncOnce(marshal);
  await syncUntil(steward, steward.getByText("Where to go"));
  const addressAfterConfirmation = await steward.getByText(ADDRESS).count();
  return { addressBeforeConfirmation, addressAfterConfirmation };
}

/** The Steward ends the agreement; the Marshal's device loses the lent roster. */
async function end(steward: Page, marshal: Page) {
  await steward.getByRole("tab", { name: "Circles", exact: true }).click();
  await steward.getByRole("listitem").filter({ hasText: FELLOWSHIP }).click();
  await button(steward, "End").click();
  await steward.getByText("This Fellowship assists no Chapter.").waitFor();
  await syncOnce(steward);
  await openChapter(marshal);
  await syncUntil(marshal, marshal.getByText(reached(0), { exact: true }));
  await toCall(marshal, NEED);
  // With the roster gone the console no longer knows the Gallant's name.
  const confirmed = await list(marshal, "Summons sent")
    .filter({ hasText: "Confirmed" })
    .count();
  const offered = await marshal
    .getByRole("switch", { name: LENT, exact: true })
    .count();
  return { stillConfirmed: confirmed, offeredAfterEnd: offered };
}

export async function assistEvidence(
  browser: Browser,
  at: At,
  options: Options,
  marshal: Member,
) {
  const { context, page } = await device(browser, at.url, options);
  await found(page, at.keep);
  const stewardScans = await agree(page);
  const summoned = await summon(marshal.page, at);
  const answered = await answer(page, marshal.page);
  const ended = await end(page, marshal.page);
  await context.close();
  return {
    ...summoned,
    ...answered,
    ...ended,
    scans: [...stewardScans, ...summoned.scans],
  };
}

export type AssistEvidence = Awaited<ReturnType<typeof assistEvidence>>;

/** What the assist evidence must show; empty when the run passed. */
export function assistProblems(evidence: AssistEvidence): string[] {
  const checks: [boolean, string][] = [
    [
      evidence.listedBeforeIncluding === 0,
      "a Fellowship's member was a candidate before the Marshal included them",
    ],
    [
      evidence.addressBeforeConfirmation === 0 &&
        evidence.addressAfterConfirmation > 0,
      "the Fellowship's member did not read the address only once confirmed",
    ],
    [
      evidence.stillConfirmed === 1,
      "the Summons confirmed before the agreement ended did not stand",
    ],
    [
      evidence.offeredAfterEnd === 0,
      "the lent roster was still offered after the agreement ended",
    ],
    [
      evidence.scans.every((scan) => scan.violations.length === 0),
      "WCAG violations on the assist section or the console with a lent roster",
    ],
  ];
  return checks.filter(([ok]) => !ok).map(([, problem]) => problem);
}
