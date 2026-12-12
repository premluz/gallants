// The Quests tab as the evidence run uses it in a browser (TEST-018, TEST-026): the way
// to open it after a sync, a card by its title, and the steps a member takes on one.
import type { Locator, Page } from "playwright";
import { QUEST_COPY } from "../src/quests/questCopy.ts";
import { tab } from "./chroniclePages.ts";
import { button } from "./dispatchPages.ts";
import { syncOnce } from "./memberReportFlows.ts";
import { TITLES } from "./questHarness.ts";

const copy = QUEST_COPY;
const SYNC_TRIES = 6;
const OUTCOME_MS = 3_000;
const KNOWN: readonly string[] = Object.values(TITLES);
export const ADDRESS = "Invented Yard behind the Old Town hall";
export type Seat = "place" | "waiting" | "none";

const title = (page: Page | Locator, name: string) =>
  page.getByRole("heading", { name, exact: true });

/** The card around a title: the nearest ancestor holding the places line. */
export const cardOf = (page: Page, name: string): Locator =>
  title(page, name).locator(
    "xpath=ancestor::*[.//*[contains(normalize-space(), 'going') or contains(normalize-space(), 'places taken')]][1]",
  );

/** Syncs from the Circles tab, then opens Quests, until `outcome` shows. */
export async function questsWith(page: Page, outcome: (p: Page) => Locator) {
  for (let tries = 1; tries <= SYNC_TRIES; tries += 1) {
    await tab(page, "Circles").click();
    await syncOnce(page);
    await tab(page, copy.tab).click();
    try {
      await outcome(page).waitFor({ timeout: OUTCOME_MS });
      return;
    } catch (error) {
      if (!(error instanceof Error && error.name === "TimeoutError"))
        throw error;
    }
  }
  throw new Error(
    `Quests never showed ${outcome(page)} in ${SYNC_TRIES} syncs`,
  );
}

export const sync = (page: Page) =>
  questsWith(page, (p) =>
    p.getByRole("heading", { name: copy.heading, exact: true }),
  );

export const withTitle = (name: string) => (page: Page) => title(page, name);

export async function propose(page: Page, name: string, places: number) {
  await page
    .getByRole("textbox", { name: copy.propose.title, exact: true })
    .fill(name);
  await page
    .getByRole("textbox", { name: copy.propose.description, exact: true })
    .fill("Invented work, proposed from a device");
  await page
    .getByLabel(copy.propose.capacity, { exact: true })
    .fill(`${places}`);
  await button(page, copy.propose.send).click();
  await page.getByText(copy.propose.sent, { exact: true }).waitFor();
}

export async function setPlace(page: Page, name: string, point: string) {
  const card = cardOf(page, name);
  await card
    .getByRole("textbox", { name: copy.place.address, exact: true })
    .fill(ADDRESS);
  await card
    .getByRole("textbox", { name: copy.place.point, exact: true })
    .fill(point);
  await button(card, copy.place.save).click();
  await card.getByText(ADDRESS, { exact: true }).waitFor();
}

/** Where this device's persona stands on one card. */
export async function seatOn(page: Page, name: string): Promise<Seat> {
  const card = cardOf(page, name);
  if ((await card.getByText(copy.seats.place, { exact: true }).count()) > 0)
    return "place";
  if ((await card.getByText(copy.seats.waiting, { exact: true }).count()) > 0)
    return "waiting";
  return "none";
}

/** The card's word that this persona holds a place or waits for one. */
export const seatShown = (card: Locator) =>
  card
    .getByText(copy.seats.place, { exact: true })
    .or(card.getByText(copy.seats.waiting, { exact: true }));

export const seated = (card: Locator) => seatShown(card).waitFor();

export async function answerGoing(page: Page, name: string) {
  const card = cardOf(page, name);
  await card
    .getByRole("radio", { name: copy.answers.going, exact: true })
    .click();
  await seated(card);
}

/** The fixture titles the page shows, in the order it shows them. */
export async function shownOrder(page: Page): Promise<string[]> {
  const headings = await page.getByRole("heading").allTextContents();
  return headings.filter((text) => KNOWN.includes(text));
}

/** The fixture titles of the list layout's rows, in order. */
export async function listOrder(page: Page): Promise<string[]> {
  const rows = await page
    .getByRole("list", { name: copy.heading, exact: true })
    .getByRole("listitem")
    .allTextContents();
  return rows.flatMap((row) => KNOWN.filter((known) => row.includes(known)));
}

/** The calendar file a Muster's card offers, decoded. */
export async function calendarOf(page: Page, name: string): Promise<string> {
  const link = cardOf(page, name).getByRole("link", {
    name: copy.calendar,
    exact: true,
  });
  const href = (await link.getAttribute("href")) ?? "";
  return decodeURIComponent(href.slice(href.indexOf(",") + 1));
}
