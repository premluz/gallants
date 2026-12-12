// TEST-024 in a browser against a Keep (TASK-071): with push off, every notification
// type is raised for one Gallant and all but `membership` are listed on opening the tab;
// read marks hold; a type set off is hidden; push registers both personas with the
// types that may wake; the Keep wakes the device for an event and from its clock with
// a type and a nonce only; the service worker shows the fixed text, quiet when asked.
import type { LocalPush } from "@gallants/keep/testing";
import { NOTIFICATION_TYPES, type NotificationType } from "@gallants/protocol";
import { type Browser, chromium, type Page } from "playwright";
import { NOTICE_COPY } from "../src/notices/noticeCopy.ts";
import { type At, joined } from "./dispatchPages.ts";
import { FELLOWSHIP } from "./noticeFellowship.ts";
import { summonOnKeep } from "./noticeHarness.ts";
import {
  counted,
  markAllRead,
  openNotifications,
  setType,
  standInPushService,
  storedQuietHours,
  syncUntilListed,
  tab,
  toggle,
  waitFor,
} from "./noticePages.ts";
import { LATER_MS, raised, SUMMONS } from "./noticeRaise.ts";
import { deliverWake } from "./noticeWorker.ts";
import { choose } from "./reportFlows.ts";
import { CHAPTER } from "./reportHarness.ts";
import { scanOpenPage } from "./screenScans.ts";

const GALLANT = "Hester Quill";
/**
 * The types the run expects listed: each but `membership`. The run has the Gallant
 * admitted to a Fellowship, but an admission arrives in the first pull the Keep allows
 * of that Circle, which is the baseline and raises nothing (Q-040). What the device
 * lists for it is reported as `membershipOnAdmission`, unchecked until that is decided.
 */
export const LISTED: readonly NotificationType[] = NOTIFICATION_TYPES.filter(
  (type) => type !== "membership",
);

/**
 * The clocked type the Keep wakes the device for. Three are due at once, and the Keep
 * sends a device one wake a window: of those held, the last of high urgency, which is
 * the waiting Call (ADR-029, decision 5).
 */
export const CLOCK_WAKE: NotificationType = "call_waiting";

type Options = { viewport: { width: number; height: number }; tags: string[] };
type Gallant = Awaited<ReturnType<typeof joined>>;
// The old headless mode denies notification permission inside service workers, so a
// wake could never be shown; the new headless mode behaves like Chrome. Only this run
// uses it, as the other flows are tuned to the old mode.
const CHROMIUM_NEW_HEADLESS = "chromium";

/** With push off: each type listed once, kept across a reload, then all read. */
async function listed(at: At, gallant: Gallant) {
  const { page } = gallant;
  await openNotifications(page);
  const beforeEvents = await counted(page, LISTED);
  const raisedFor = await raised(at, gallant);
  await openNotifications(page);
  for (const type of LISTED) await syncUntilListed(page, type);
  const onOpen = await counted(page, LISTED);
  const membershipOnAdmission =
    (await counted(page, ["membership"])).membership ?? 0;
  const badge = (await tab(page).textContent()) ?? "";
  await page.reload();
  await openNotifications(page);
  const afterReload = await counted(page, LISTED);
  const scans = await scanOpenPage(page, "notifications");
  await markAllRead(page);
  const badgeAfterRead = (await tab(page).textContent()) ?? "";
  const seen = {
    beforeEvents,
    onOpen,
    membershipOnAdmission,
    afterReload,
    badge,
    badgeAfterRead,
    scans,
  };
  return { ...raisedFor, seen };
}

// Preferences are kept per Circle and the Gallant is in two by now: a type wakes
// no device only when it is off in each, so both are set.
async function preferred(page: Page) {
  for (const circle of [CHAPTER.name, FELLOWSHIP.name]) {
    await choose(page, NOTICE_COPY.prefs.circle, circle);
    await setType(page, "role", "off");
    await setType(page, CLOCK_WAKE, "quiet");
  }
  await toggle(page, NOTICE_COPY.quiet.isOn, true);
  const quietHours = await storedQuietHours(page);
  // Off again, so whether a wake is quiet does not hang on the hour of the run.
  await toggle(page, NOTICE_COPY.quiet.isOn, false);
  const roleWhenOff = (await counted(page, ["role"])).role;
  return { quietHours, roleWhenOff };
}

async function wakeOf(push: LocalPush, type: NotificationType) {
  return waitFor(
    `a wake for ${type}`,
    async () =>
      push.sent.find((wake) => JSON.parse(wake.body).t === type) ?? null,
  );
}

/** Push on: the Keep wakes the device for an event and from its clock. */
async function woken(
  at: At,
  gallant: Gallant,
  push: LocalPush,
  summoned: Awaited<ReturnType<typeof listed>>,
) {
  const { page } = gallant;
  await standInPushService(page);
  await toggle(page, NOTICE_COPY.push.isOn, true);
  const devices = await waitFor("two registrations", async () => {
    const held = await push.devices();
    return held.length >= 2 ? held : null;
  });
  await summonOnKeep(at.keep, summoned.marshal, {
    call: summoned.call,
    gallant: gallant.me,
    replyBy: Date.now() + LATER_MS,
    label: SUMMONS.later,
  });
  const eventWake = await wakeOf(push, "summons");
  await push.tick();
  const clockWake = await wakeOf(push, CLOCK_WAKE);
  const quietShown = await deliverWake(page, clockWake.body, CLOCK_WAKE);
  const loudShown = await deliverWake(page, eventWake.body, "summons");
  return { devices, quietShown, loudShown };
}

async function onDevice(
  browser: Browser,
  at: At,
  options: Options,
  push: LocalPush,
) {
  const gallant = await joined(browser, at, options, GALLANT);
  const summoned = await listed(at, gallant);
  const prefs = await preferred(gallant.page);
  const wakes = await woken(at, gallant, push, summoned);
  await gallant.close();
  return {
    gallant: gallant.me,
    ...summoned.seen,
    ...prefs,
    devices: wakes.devices.map((d) => ({
      device: d.device,
      persona: d.persona,
      types: d.types,
    })),
    bodies: push.sent.map((wake) => wake.body),
    quietShown: wakes.quietShown,
    loudShown: wakes.loudShown,
  };
}

export async function noticeEvidence(
  at: At,
  options: Options,
  push: LocalPush,
) {
  const browser = await chromium.launch({ channel: CHROMIUM_NEW_HEADLESS });
  try {
    return await onDevice(browser, at, options, push);
  } finally {
    await browser.close();
  }
}

export type NoticeEvidence = Awaited<ReturnType<typeof noticeEvidence>>;
