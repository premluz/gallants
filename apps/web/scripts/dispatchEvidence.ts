// TASK-054's evidence run: TEST-016 from Summons to Deed, then TEST-026 for Summons,
// where three accept a Call that needs one, two of them with no connection.
import type { Hex, KeyPair } from "@gallants/protocol";
import type { Browser, Page } from "playwright";
import { shownAs } from "../src/dispatch/dispatchRules.ts";
import { assistEvidence, assistProblems } from "./assistFlows.ts";
import { summonsToDeed } from "./dispatchFlows.ts";
import {
  acceptByScript,
  openMemberCallFor,
  summonsOf,
} from "./dispatchHarness.ts";
import {
  type At,
  button,
  dispatchPeople,
  type Member,
  PEOPLE,
  PHONE,
  sent,
  toCall,
} from "./dispatchPages.ts";
import { syncOnce } from "./memberReportFlows.ts";
import { CHAPTER } from "./reportHarness.ts";

const SECOND_NEED = "A second invented errand, for one Gallant only";
const RELEASED = "Thank you. You were not needed in the end and are released.";
const SCANNED = 4;

type Options = { viewport: { width: number; height: number }; tags: string[] };
type Outcome = "confirmed" | "superseded" | "other";

/** The second Summons reaches the device, which then accepts with no connection. */
async function acceptOffline(page: Page) {
  const second = page.getByText(`From ${CHAPTER.name}`).nth(1);
  for (let tries = 0; (await second.count()) === 0; tries += 1) {
    if (tries > 0) throw new Error("the second Summons did not arrive");
    await syncOnce(page);
  }
  await page.context().setOffline(true);
  await button(page, "Accept").click();
  await page.getByText("Accepted, waiting for a Marshal's device").waitFor();
  await page.context().setOffline(false);
  await syncOnce(page);
}

/** How the second Summons reads on a Gallant's own page after the next sync. */
async function onDevice(page: Page): Promise<Outcome> {
  await syncOnce(page);
  if ((await page.getByText(RELEASED, { exact: true }).count()) > 0) {
    return "superseded";
  }
  const confirmed = page.getByText("Confirmed", { exact: true });
  return (await confirmed.count()) > 0 ? "confirmed" : "other";
}

async function atConsole(page: Page, name: string): Promise<Outcome> {
  const line = (await sent(page, name).textContent()) ?? "";
  if (line.includes("Released: another Gallant was confirmed first")) {
    return "superseded";
  }
  return line.includes("Confirmed") ? "confirmed" : "other";
}

async function byScript(keep: string, member: KeyPair, call: Hex) {
  const summons = await summonsOf(keep, member, call);
  // Read from the Keep, so nothing of it waits on a device.
  const view = { ...summons, subject: member.publicKey, isWaiting: false };
  const shown = shownAs(view, undefined, Date.now());
  return shown === "confirmed" || shown === "superseded" ? shown : "other";
}

type People = {
  marshal: Member;
  accepts: Member;
  declines: Member;
  silent: KeyPair;
};

async function overAcceptance(at: At, people: People) {
  const { marshal, accepts, declines, silent } = people;
  const call = await openMemberCallFor(at.keep, at.warden, SECOND_NEED);
  await syncOnce(marshal.page);
  await toCall(marshal.page, SECOND_NEED);
  const names = [PEOPLE.accepts, PEOPLE.declines, PEOPLE.silent];
  for (const name of names) {
    await button(marshal.page, `Summon ${name}`).click();
    await sent(marshal.page, name).waitFor();
  }
  await syncOnce(marshal.page);
  await acceptOffline(accepts.page);
  await acceptOffline(declines.page);
  await acceptByScript(at.keep, silent, call);
  await syncOnce(marshal.page);
  await toCall(marshal.page, SECOND_NEED);
  const consoleShows: Outcome[] = [];
  for (const name of names) {
    consoleShows.push(await atConsole(marshal.page, name));
  }
  const devicesShow = [
    await onDevice(accepts.page),
    await onDevice(declines.page),
    await byScript(at.keep, silent, call),
  ];
  return { consoleShows, devicesShow };
}

export async function dispatchEvidence(
  browser: Browser,
  at: At,
  options: Options,
) {
  const people = await dispatchPeople(browser, at, options);
  const toDeed = await summonsToDeed(browser, at, people);
  const over = await overAcceptance(at, people);
  const { marshal, accepts, declines } = people;
  const assist = await assistEvidence(browser, at, options, marshal);
  for (const member of [marshal, accepts, declines]) await member.close();
  return { ...toDeed, over, assist };
}

export type DispatchEvidence = Awaited<ReturnType<typeof dispatchEvidence>>;

const EXPECTED_OUTCOMES = ["confirmed", "superseded", "superseded"];

function scanProblems(evidence: DispatchEvidence): [boolean, string][] {
  const scans = [...evidence.scans, ...evidence.notes.scans];
  return [
    [
      scans.length === 2 * SCANNED,
      "the console and the Summons were not scanned in every appearance",
    ],
    [
      scans.every((scan) => scan.violations.length === 0),
      "WCAG violations on the dispatch console or the Summons",
    ],
  ];
}

function endProblems(evidence: DispatchEvidence): [boolean, string][] {
  const { over, deeds } = evidence;
  return [
    [
      evidence.deedsBeforeFeedback === 0 &&
        deeds.length === 1 &&
        deeds[0] === evidence.gallant,
      "the Deed was not recorded once, for the Gallant, after the feedback",
    ],
    [
      [...over.devicesShow].sort().join() === EXPECTED_OUTCOMES.join() &&
        over.devicesShow.join() === over.consoleShows.join(),
      "three acceptances for one place did not read alike on every device",
    ],
  ];
}

/** What the dispatch evidence must show; empty when the run passed. */
export function dispatchProblems(evidence: DispatchEvidence): string[] {
  const { states } = evidence;
  const everyone = [
    PEOPLE.accepts,
    PEOPLE.declines,
    PEOPLE.silent,
    PEOPLE.next,
  ];
  const checks: [boolean, string][] = [
    [
      everyone.every((name) => evidence.candidatesOffline.includes(name)),
      "offline, the console did not list the four members as candidates",
    ],
    [
      evidence.addressBeforeConfirmation === 0 &&
        evidence.addressAfterConfirmation > 0,
      "the address was not withheld until the confirmation, then shown",
    ],
    [
      states.accepted.includes("Confirmed") && states.accepted.includes(PHONE),
      "the console does not show the confirmed Gallant's released contact",
    ],
    [
      states.declined.includes("Declined") &&
        states.silent.includes("No answer in time"),
      "the console does not show the declined and the expired Summons",
    ],
    [evidence.nextProposed, "no next candidate after the expired Summons"],
    [evidence.notes.bothWays, "notes did not pass both ways"],
    ...endProblems(evidence),
    ...scanProblems(evidence),
  ];
  const assist = assistProblems(evidence.assist);
  const failed = checks
    .filter(([holds]) => !holds)
    .map(([, problem]) => problem);
  return [...failed, ...assist];
}
