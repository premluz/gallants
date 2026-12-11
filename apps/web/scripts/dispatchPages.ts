// The people and pages of the dispatch evidence (TEST-016, TEST-026): who plays which
// part, and the way to a Call on a Marshal's page and to a Summons on a Gallant's.
import type { Hex, SignedEvent } from "@gallants/protocol";
import type { Browser, Locator, Page } from "playwright";
import { device, syncUntil } from "./circleFlows.ts";
import type { Coat } from "./coatFlows.ts";
import { scriptedMember } from "./dispatchHarness.ts";
import { grantWithStatus } from "./intakeHarness.ts";
import { AREA, CHAPTER } from "./reportHarness.ts";
import { joinNamed, openChapter, rows } from "./rosterFlows.ts";

// Invented people, like every name in the fixtures.
export const PEOPLE = {
  marshal: "Ilse Brandt",
  accepts: "Mirek Oswin",
  declines: "Hana Lindqvist",
  silent: "Petra Vance",
  next: "Anselm Roke",
} as const;
export const NEED = "A weekly shop for an invented neighbour on Cooper Row";
/** The address `visitorReports` gives; a Gallant reads it only once confirmed. */
export const ADDRESS = "7 Invented Lane";
/** A number from the range reserved for drama, which nobody answers. */
export const PHONE = "07700 900123";
const CRAFT_LABEL = "Shopping and errands";

type Options = { viewport: { width: number; height: number }; tags: string[] };
export type At = {
  url: string;
  keep: string;
  invite: string;
  warden: SignedEvent;
};
export type Member = { page: Page; me: Hex; close: () => Promise<void> };

export const button = (scope: Page | Locator, name: string | RegExp) =>
  scope.getByRole("button", { name, exact: true });
export const list = (page: Page, name: string) =>
  page.getByRole("list", { name, exact: true }).getByRole("listitem");

/** A coat of arms with the craft the Calls need, in the Chapter's area. */
export function helperCoat(): Coat {
  if (AREA === undefined) throw new Error("the form lists no areas");
  return [
    ["Your first craft", CRAFT_LABEL],
    ["How well you know it", "Capable"],
    ["Your area", AREA.label],
  ];
}

/** A device whose named persona joined the Chapter with the craft the Call needs. */
export async function joined(
  browser: Browser,
  at: At,
  options: Options,
  name: string,
): Promise<Member> {
  const { context, page } = await device(browser, at.url, options);
  const me = await joinNamed(page, at, name, helperCoat());
  await syncUntil(page, rows(page).filter({ hasText: name }));
  return { page, me, close: () => context.close() };
}

/** A sync remounts the Chapter's page, so the way to the Call is walked again. */
export async function toCall(page: Page, need = NEED) {
  const heading = page.getByRole("heading", { name: need, exact: true });
  // With no sync since the last visit the Call is still the open page.
  if ((await heading.count()) > 0) return;
  await openChapter(page);
  await button(page, /^Dispatch console/).click();
  await list(page, "Dispatch console").filter({ hasText: need }).click();
  await heading.waitFor();
}

export const sent = (page: Page, name: string) =>
  list(page, "Summons sent").filter({ hasText: name });
export const candidate = (page: Page, name: string) =>
  list(page, "Candidates").filter({ hasText: name });

export async function toSummons(page: Page) {
  await page.getByRole("tab", { name: "Calls for Aid", exact: true }).click();
  await syncUntil(page, page.getByText(`From ${CHAPTER.name}`).first());
}

/** The Marshal, two Gallants with browsers, and two members who are only scripts. */
export async function dispatchPeople(
  browser: Browser,
  at: At,
  options: Options,
) {
  const marshal = await joined(browser, at, options, PEOPLE.marshal);
  await grantWithStatus(at.keep, marshal.me, "marshal");
  const accepts = await joined(browser, at, options, PEOPLE.accepts);
  const declines = await joined(browser, at, options, PEOPLE.declines);
  const silent = await scriptedMember(at.keep, PEOPLE.silent);
  await scriptedMember(at.keep, PEOPLE.next);
  return { marshal, accepts, declines, silent };
}
