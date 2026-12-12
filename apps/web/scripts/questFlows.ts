// TEST-018 and the Muster case of TEST-026 in browsers against a Keep (TASK-062): a
// Gallant proposes a Quest with one place, a Steward publishes it and sets a Muster's
// place for those going, two Squires join and the second waits, the device's search
// orders as the Keep's does with the filters in the address, and two Squires take the
// Muster's last place offline and every device shows the same winner after sync.
import type { Browser, Page } from "playwright";
import { QUEST_COPY } from "../src/quests/questCopy.ts";
import { hashOf, NO_FILTERS, paramsOf } from "../src/quests/questRoute.ts";
import { type At, button, joined, type Member } from "./dispatchPages.ts";
import { grantWithStatus } from "./intakeHarness.ts";
import {
  keepOrder,
  questEventsOnKeep,
  seedQuests,
  TITLES,
} from "./questHarness.ts";
import {
  ADDRESS,
  answerGoing,
  calendarOf,
  cardOf,
  listOrder,
  propose,
  questsWith,
  seated,
  seatOn,
  seatShown,
  setPlace,
  shownOrder,
  sync,
  withTitle,
} from "./questPages.ts";
import { chapterCell } from "./reportHarness.ts";
import { scanOpenPage } from "./screenScans.ts";

const PEOPLE = {
  organizer: "Tamsin Holloway",
  steward: "Oskar Fenn",
  first: "Lorna Pike",
  second: "Ewan Marsh",
} as const;
const POINT_SUFFIX = "0b1x";
const copy = QUEST_COPY;

type Options = { viewport: { width: number; height: number }; tags: string[] };

async function proposed(browser: Browser, at: At, options: Options) {
  const organizer = await joined(browser, at, options, PEOPLE.organizer);
  await grantWithStatus(at.keep, organizer.me, "marshal");
  await questsWith(organizer.page, (p) =>
    p.getByRole("heading", { name: copy.propose.heading, exact: true }),
  );
  await propose(organizer.page, TITLES.proposed, 1);
  await withTitle(copy.awaiting)(organizer.page).waitFor();
  const awaiting = await organizer.page
    .getByText(copy.awaiting, { exact: true })
    .count();
  await sync(organizer.page);
  await organizer.close();
  return { awaiting };
}

async function published(browser: Browser, at: At, options: Options) {
  const steward = await joined(browser, at, options, PEOPLE.steward);
  await grantWithStatus(at.keep, steward.me, "steward");
  const proposal = cardOf(steward.page, TITLES.proposed);
  await questsWith(steward.page, () => button(proposal, copy.publish));
  await button(proposal, copy.publish).click();
  await questsWith(steward.page, withTitle(TITLES.muster));
  await setPlace(
    steward.page,
    TITLES.muster,
    `${chapterCell()}${POINT_SUFFIX}`,
  );
  await sync(steward.page);
  return steward;
}

async function joinQuest(member: Member) {
  const card = cardOf(member.page, TITLES.proposed);
  await questsWith(member.page, () => button(card, copy.join));
  await button(card, copy.join).click();
  await seated(card);
  const seat = await seatOn(member.page, TITLES.proposed);
  await sync(member.page);
  return seat;
}

/** The device's order and the Keep's, for one set of filters, in both layouts. */
async function compared(page: Page, at: At, filters: typeof NO_FILTERS) {
  const keep = await keepOrder(at.keep, paramsOf(filters, chapterCell()));
  const [top] = keep;
  if (top === undefined) throw new Error("the Keep listed nothing to compare");
  const grid = hashOf(filters);
  await page.goto(`${at.url}${grid}`);
  await page.reload();
  await withTitle(top)(page).waitFor();
  const device = await shownOrder(page);
  await page.goto(`${at.url}${hashOf({ ...filters, layout: "list" })}`);
  await page.reload();
  const rows = page.getByRole("list", { name: copy.heading, exact: true });
  await rows.getByText(top, { exact: true }).waitFor();
  const list = await listOrder(page);
  return { hash: grid, device, list, keep };
}

/** Both Squires answer going with no connection, then sync until each has the other's. */
async function lastPlace(first: Member, second: Member) {
  for (const member of [first, second]) {
    await questsWith(member.page, withTitle(TITLES.muster));
    await member.page.context().setOffline(true);
    await answerGoing(member.page, TITLES.muster);
  }
  const offline = [
    await seatOn(first.page, TITLES.muster),
    await seatOn(second.page, TITLES.muster),
  ];
  for (const member of [first, second]) {
    await member.page.context().setOffline(false);
  }
  for (const member of [first, second, first]) await sync(member.page);
  return {
    offline,
    after: [await musterView(first.page), await musterView(second.page)],
  };
}

/**
 * Where the persona stands, whether it reads the place, and its calendar file. A
 * holder is served the place by the pull after its place is decided, so that waits.
 */
async function musterView(page: Page) {
  const card = cardOf(page, TITLES.muster);
  const place = card.getByText(ADDRESS, { exact: true });
  await questsWith(page, () => seatShown(card));
  const seat = await seatOn(page, TITLES.muster);
  if (seat === "place") await questsWith(page, () => place);
  return {
    seat,
    address: await place.count(),
    calendar: await calendarOf(page, TITLES.muster),
  };
}

async function readsOffline(page: Page) {
  await page.context().setOffline(true);
  await page.reload();
  await withTitle(TITLES.muster)(page).waitFor();
  const shown = await shownOrder(page);
  await page.context().setOffline(false);
  return shown;
}

export async function questEvidence(
  browser: Browser,
  at: At,
  options: Options,
) {
  await seedQuests(at.keep);
  const proposal = await proposed(browser, at, options);
  const steward = await published(browser, at, options);
  const first = await joined(browser, at, options, PEOPLE.first);
  const second = await joined(browser, at, options, PEOPLE.second);
  const joins = [await joinQuest(first), await joinQuest(second)];
  const all = await compared(second.page, at, NO_FILTERS);
  const filtered = await compared(second.page, at, {
    ...NO_FILTERS,
    kind: "quest",
    hasPlaces: true,
  });
  await second.page.goto(`${at.url}${hashOf(NO_FILTERS)}`);
  const muster = await lastPlace(first, second);
  await sync(steward.page);
  const stewardSees =
    (await cardOf(steward.page, TITLES.muster).textContent()) ?? "";
  const scans = await scanOpenPage(second.page, "Quests");
  const offline = await readsOffline(second.page);
  for (const member of [steward, first, second]) await member.close();
  const onKeep = await questEventsOnKeep(at.keep);
  return {
    proposal,
    joins,
    all,
    filtered,
    muster,
    stewardSees,
    scans,
    offline,
    onKeep,
  };
}

export type QuestEvidence = Awaited<ReturnType<typeof questEvidence>>;
