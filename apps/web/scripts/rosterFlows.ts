// TASK-053's evidence in a browser (ADR-023, decisions 1 to 4): a member's card follows
// the profile into the Chapter, the roster lists and filters members offline, a Steward
// confirms a regulated craft and withdraws it, and leaving empties the card.
import {
  cardEntity,
  EVENT,
  type Hex,
  reduceEvents,
  type SignedEvent,
} from "@gallants/protocol";
import type { Browser, Locator, Page } from "playwright";
import { ORDER_ROOT_KEY } from "../src/order.ts";
import { device, syncUntil } from "./circleFlows.ts";
import { grantWithStatus, joinedKeys } from "./intakeHarness.ts";
import { join, syncOnce } from "./memberReportFlows.ts";
import { openCoatOfArms } from "./offlineFlows.ts";
import { SCOPE, wardenReads } from "./reportHarness.ts";
import { scanOpenPage } from "./screenScans.ts";

// An invented person, like every name in the fixtures.
const NAME = "Odile Varga";
const CRAFT = "Nursing";
const AREA = "Millbrook";
const FIRST_COAT = [
  ["Your first craft", CRAFT],
  ["How well you know it", "Expert"],
  ["Your area", AREA],
] as const;
const LANGUAGES = "pl en";

type Options = { viewport: { width: number; height: number }; tags: string[] };
type At = { url: string; keep: string; invite: string };

const button = (scope: Page | Locator, name: string) =>
  scope.getByRole("button", { name, exact: true });

// An optional field's name ends with Astryx's "optional" mark, so the label is its start.
export async function choose(page: Page, label: string, option: string) {
  await page.getByRole("combobox", { name: new RegExp(`^${label}`) }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

export const rows = (page: Page) =>
  page.getByRole("list", { name: "Roster", exact: true }).getByRole("listitem");

export async function openChapter(page: Page) {
  await page.getByRole("tab", { name: "Circles", exact: true }).click();
  await page.getByRole("listitem").first().click();
}

type Coat = readonly (readonly [label: string, option: string])[];

/** A named coat of arms, by default with a regulated craft, then the Chapter joined. */
export async function joinNamed(
  page: Page,
  at: At,
  name = NAME,
  coat: Coat = FIRST_COAT,
): Promise<Hex> {
  await openCoatOfArms(page);
  await page.getByRole("radio", { name: "Visor up", exact: true }).click();
  await page.getByRole("textbox", { name: "Real name" }).fill(name);
  for (const [label, option] of coat) await choose(page, label, option);
  await button(page, "Save my named coat of arms").click();
  await page.getByRole("heading", { name, exact: true }).waitFor();
  await page.getByRole("tab", { name: "Circles", exact: true }).click();
  const before = new Set(await joinedKeys(at.keep));
  await join(page, at.invite);
  const [me, ...others] = (await joinedKeys(at.keep)).filter(
    (key) => !before.has(key),
  );
  if (me === undefined || others.length > 0) {
    throw new Error("expected one new member on the Keep");
  }
  return me;
}

/** Languages and a travel radius on the profile, which the card then follows. */
async function editReach(page: Page) {
  await openCoatOfArms(page);
  await page.getByRole("radio", { name: "Visor up", exact: true }).click();
  await button(page, "Edit coat of arms").click();
  await page
    .getByRole("textbox", { name: "Languages you speak" })
    .fill(LANGUAGES);
  await choose(page, "How far you travel to help", "Up to 10 km");
  await button(page, "Save changes").click();
  await page.getByRole("heading", { name: NAME, exact: true }).waitFor();
  await openChapter(page);
  await syncUntil(page, rows(page).filter({ hasText: "Speaks pl, en" }));
}

/** Offline: the filters narrow the roster, and a confirmation shows and goes. */
async function workOffline(page: Page) {
  const mine = rows(page).filter({ hasText: NAME });
  await page.context().setOffline(true);
  const all = await rows(page).count();
  const counts: Record<string, number> = {};
  for (const [label, option] of [
    ["Craft", CRAFT],
    ["Language", "pl"],
    ["Area", AREA],
  ] as const) {
    await choose(page, label, option);
    await mine.waitFor();
    counts[label] = await rows(page).count();
  }
  await button(mine, `Confirm ${CRAFT}`).click();
  await mine.getByText(`${CRAFT}: Expert, confirmed`).waitFor();
  const scans = await scanOpenPage(page, "roster");
  await button(mine, `Withdraw ${CRAFT}`).click();
  await mine.getByText(`${CRAFT}: Expert, unconfirmed`).waitFor();
  await page.context().setOffline(false);
  await syncOnce(page);
  return { all, counts, scans };
}

function onKeep(log: SignedEvent[], me: Hex) {
  const state = reduceEvents(log, ORDER_ROOT_KEY);
  const cards = log.filter(
    ({ header }) =>
      header.type === EVENT.profileSet &&
      header.entity === cardEntity(SCOPE, me),
  );
  return {
    card: state.cards[me]?.fields ?? null,
    cardEvents: cards.length,
    confirmed: state.confirmations[me] ?? [],
    confirmations: log.filter((e) => e.header.type === EVENT.craftConfirmed)
      .length,
    status: state.memberships[me]?.status ?? null,
  };
}

export async function rosterEvidence(
  browser: Browser,
  at: At,
  options: Options,
) {
  const { context, page } = await device(browser, at.url, options);
  const me = await joinNamed(page, at);
  await syncUntil(page, rows(page).filter({ hasText: NAME }));
  await editReach(page);
  await grantWithStatus(at.keep, me, "steward");
  const mine = rows(page).filter({ hasText: NAME });
  await syncUntil(page, button(mine, `Confirm ${CRAFT}`));
  const offline = await workOffline(page);
  const joined = onKeep(await wardenReads(at.keep), me);
  await button(page, "Leave this Circle").click();
  await button(page.getByRole("alertdialog"), "Leave").click();
  await page.getByRole("textbox", { name: "Invite or Circle code" }).waitFor();
  await syncOnce(page);
  const left = onKeep(await wardenReads(at.keep), me);
  await context.close();
  return { ...offline, joined, left };
}

export type RosterEvidence = Awaited<ReturnType<typeof rosterEvidence>>;

const SCANNED = 4;

/** What the roster evidence must show; empty when the run passed. */
export function rosterProblems(roster: RosterEvidence): string[] {
  const { joined, left, counts, scans } = roster;
  const checks: [boolean, string][] = [
    [
      joined.card?.name === NAME && joined.card.languages === LANGUAGES,
      "the Keep does not hold the member's card with name and languages",
    ],
    [
      roster.all > 1 && Object.values(counts).every((count) => count === 1),
      "the roster's filters did not narrow it to the one member",
    ],
    [
      joined.confirmations === 1 && joined.confirmed.length === 0,
      "the Keep does not hold one confirmation, withdrawn",
    ],
    [
      left.status === "gone" && left.card === null,
      "leaving did not end the membership and take the card off the roster",
    ],
    [
      left.cardEvents > joined.cardEvents,
      "leaving did not write the card empty",
    ],
    [
      scans.length === SCANNED,
      "the roster was not scanned in every appearance",
    ],
    [
      scans.every((scan) => scan.violations.length === 0),
      "WCAG violations on the roster",
    ],
  ];
  return checks.filter(([holds]) => !holds).map(([, problem]) => problem);
}
