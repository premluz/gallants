// TEST-019's web path (TASK-041): found a Chapter, have it recognized, admit a
// co-founder, invite by code to a device that is offline, vouch twice, confirm the
// Accolade, grant and revoke a Marshal and see the role holders, against a local Keep.
import {
  EVENT,
  reduceEvents,
  type SignedEvent,
  scopeReaders,
} from "@gallants/protocol";
import type { Browser, Locator, Page } from "playwright";
import { ORDER_ROOT_KEY } from "../src/order.ts";
import {
  CATO_KEY,
  catoVouches,
  recognizeAndAskToJoin,
  untilKeep,
} from "./circleHarness.ts";
import { registerOffline, violations } from "./offlineFlows.ts";
import { OUT_DIR } from "./screenScans.ts";

const NAME = "Chapter of Larkmere";
const SHOWN = 8;
const SYNC_TRIES = 6;
const OUTCOME_MS = 3_000;

type Options = { viewport: { width: number; height: number }; tags: string[] };

export async function device(browser: Browser, url: string, options: Options) {
  const context = await browser.newContext({ viewport: options.viewport });
  const page = await context.newPage();
  await page.goto(url);
  await registerOffline(page, options.tags);
  await page.getByRole("tab", { name: "Circles", exact: true }).click();
  return { context, page };
}

const short = (key: string) => `${key.slice(0, SHOWN)}…`;
/** A member's row: role holders are listed too, but only members count vouches. */
// The roster lists members too, so a member's row is looked for in its own list.
const row = (page: Page, key: string) =>
  page
    .getByRole("list", { name: "Members", exact: true })
    .getByRole("listitem")
    .filter({ hasText: short(key) })
    .filter({ hasText: "vouches" });
const button = (scope: Page | Locator, name: string) =>
  scope.getByRole("button", { name, exact: true });

/** Syncs until `outcome` shows: a sync can need a second pass to be let read. */
export async function syncUntil(page: Page, outcome: Locator): Promise<number> {
  for (let tries = 1; tries <= SYNC_TRIES; tries += 1) {
    await button(page, "Sync now").click();
    try {
      await outcome.waitFor({ timeout: OUTCOME_MS });
      return tries;
    } catch (error) {
      if (!(error instanceof Error && error.name === "TimeoutError"))
        throw error;
    }
  }
  throw new Error(`still not shown after ${SYNC_TRIES} syncs: ${outcome}`);
}

const ofType = (events: SignedEvent[], type: string) =>
  events.filter((e) => e.header.type === type);

/** The founder's part up to an invite code; returns the scope and the code. */
async function found(page: Page, keep: string, tags: string[]) {
  const listViolations = await violations(page, tags);
  await page.getByRole("textbox", { name: "Name", exact: true }).fill(NAME);
  await page
    .getByRole("textbox", { name: "Co-founding Stewards" })
    .fill(CATO_KEY);
  await button(page, "Found the Circle").click();
  await page.getByRole("listitem").filter({ hasText: NAME }).click();
  const code = await page
    .getByRole("textbox", { name: "Recognition code" })
    .inputValue();
  const pendingViolations = await violations(page, tags);
  const scope = await recognizeAndAskToJoin(keep, code);
  await syncUntil(page, row(page, CATO_KEY));
  await button(row(page, CATO_KEY), "Admit").click();
  await row(page, CATO_KEY)
    .getByText(/^Member/)
    .waitFor();
  await button(page, "Sync now").click();
  await untilKeep(keep, scope, () => true);
  await button(page, "Create an invite code").click();
  const invite = await page
    .getByRole("textbox", { name: "Invite code" })
    .inputValue();
  return {
    scope,
    invite,
    violations: [...listViolations, ...pendingViolations],
  };
}

/** The member's part, offline: join with the invite and read the persona code. */
async function joinOffline(page: Page, invite: string, tags: string[]) {
  await page.context().setOffline(true);
  await page
    .getByRole("textbox", { name: "Invite or Circle code" })
    .fill(invite);
  await page.getByRole("radio", { name: "Visor up", exact: true }).click();
  await button(page, "Join").click();
  const entry = page.getByRole("listitem").first();
  await entry.waitFor();
  const joinViolations = await violations(page, tags);
  await entry.click();
  const key = await page
    .getByRole("textbox", { name: "Your persona code" })
    .inputValue();
  await page.context().setOffline(false);
  await syncUntil(page, page.getByRole("heading", { name: NAME }));
  return { key, violations: joinViolations };
}

/** What TEST-019's web path must show; empty when it did. */
export function circleProblems(
  result: Awaited<ReturnType<typeof circleEvidence>>,
): string[] {
  const checks: [boolean, string][] = [
    [result.isMemberOnKeep, "the invited member is not a member on the Keep"],
    [result.vouchesOnKeep === 2, "the Keep does not hold two vouches"],
    [result.isGallantOnKeep, "the Accolade did not take on the Keep"],
    [!result.isMarshalOnKeep, "the revoked Marshal still holds the role"],
    [result.holdersShownToMember, "the member's device shows no role holders"],
    [result.violations.length === 0, `WCAG: ${result.violations.join(" ")}`],
  ];
  return checks.filter(([isMet]) => !isMet).map(([, problem]) => problem);
}

export async function circleEvidence(
  browser: Browser,
  url: string,
  keep: string,
  options: Options,
) {
  const alda = await device(browser, url, options);
  const bran = await device(browser, url, options);
  const founded = await found(alda.page, keep, options.tags);
  const joined = await joinOffline(bran.page, founded.invite, options.tags);
  const { page } = alda;
  const branRow = () => row(page, joined.key);

  await syncUntil(page, branRow().getByText(/^Member/));
  await button(branRow(), "Vouch").click();
  await branRow()
    .getByText(/1 vouches/)
    .waitFor();
  await button(page, "Sync now").click();
  await untilKeep(
    keep,
    founded.scope,
    (e) => ofType(e, EVENT.vouchGiven).length === 1,
  );
  await catoVouches(keep, founded.scope, joined.key);
  await syncUntil(page, branRow().getByText(/2 vouches/));
  await button(branRow(), "Confirm the Accolade").click();
  await button(branRow(), "Make Marshal").click();
  const marshal = page.getByRole("listitem").filter({ hasText: /^Marshal/ });
  await marshal.filter({ hasText: short(joined.key) }).waitFor();
  const pageViolations = await violations(page, options.tags);
  await page.screenshot({ path: `${OUT_DIR}circle-page.png`, fullPage: true });
  await button(marshal, "Revoke").click();
  await marshal.waitFor({ state: "detached" });
  await button(page, "Sync now").click();

  const log = await untilKeep(
    keep,
    founded.scope,
    (e) => ofType(e, EVENT.roleRevoked).length === 1,
  );
  const readers = scopeReaders(log, founded.scope, ORDER_ROOT_KEY);
  const held = reduceEvents(log, ORDER_ROOT_KEY);
  const onMembersDevice = await syncUntil(
    bran.page,
    bran.page
      .getByRole("list", { name: "Role holders", exact: true })
      .getByRole("listitem")
      .filter({ hasText: "Gallant" })
      .filter({ hasText: "(you)" }),
  );
  await alda.context.close();
  await bran.context.close();
  return {
    isGallantOnKeep: readers.holds(joined.key, "gallant"),
    isMarshalOnKeep: readers.holds(joined.key, "marshal"),
    vouchesOnKeep: held.vouches[joined.key]?.length ?? 0,
    isMemberOnKeep: readers.isMember(joined.key),
    holdersShownToMember: onMembersDevice > 0,
    violations: [
      ...founded.violations,
      ...joined.violations,
      ...pageViolations,
    ],
    screenshot: "circle-page.png",
  };
}
