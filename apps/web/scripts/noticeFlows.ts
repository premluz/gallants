// TEST-024 in a browser against a Keep (TASK-071): with push off, a Gallant's role,
// a new Report and a Summons about to expire are each listed once on opening the tab;
// read marks hold; a type set off is hidden; push registers both personas with the
// types that may wake; the Keep wakes the device for an event and from its clock with
// a type and a nonce only; the service worker shows the fixed text, quiet when asked.
import type { LocalPush } from "@gallants/keep/testing";
import type { NotificationType } from "@gallants/protocol";
import { type Browser, chromium, type Page } from "playwright";
import { NOTICE_COPY } from "../src/notices/noticeCopy.ts";
import { openMemberCallFor } from "./dispatchHarness.ts";
import { type At, joined } from "./dispatchPages.ts";
import { grantWithStatus } from "./intakeHarness.ts";
import { scriptedMarshal, summonOnKeep } from "./noticeHarness.ts";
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
import { deliverWake } from "./noticeWorker.ts";
import { scanOpenPage } from "./screenScans.ts";

// Invented people and need, like every name in the fixtures.
const PEOPLE = { gallant: "Hester Quill", marshal: "Ambrose Tull" } as const;
const NEED = "Invented errand for TEST-024 on Lantern Row";
const MINUTE_MS = 60_000;
/** Inside the 15-minute warning, so the Summons is about to expire at once. */
const SOON_MS = 10 * MINUTE_MS;
const LATER_MS = 120 * MINUTE_MS;
export const LISTED: readonly NotificationType[] = [
  "role",
  "report_new",
  "summons",
  "summons_expiring",
];

type Options = { viewport: { width: number; height: number }; tags: string[] };
type Gallant = Awaited<ReturnType<typeof joined>>;
// The old headless mode denies notification permission inside service workers, so a
// wake could never be shown; the new headless mode behaves like Chrome. Only this run
// uses it, as the other flows are tuned to the old mode.
const CHROMIUM_NEW_HEADLESS = "chromium";

// A new Warden's first pull of the Reports is the baseline, so the Report is raised
// only once the device has synced as a Warden; raised earlier it is rightly not listed.
async function raised(at: At, gallant: Gallant) {
  await grantWithStatus(at.keep, gallant.me, "warden");
  await syncUntilListed(gallant.page, "role");
  const marshal = await scriptedMarshal(at.keep, PEOPLE.marshal);
  const call = await openMemberCallFor(at.keep, at.warden, NEED);
  const replyBy = Date.now() + SOON_MS;
  await summonOnKeep(at.keep, marshal, {
    call,
    gallant: gallant.me,
    replyBy,
    label: "soon",
  });
  return { marshal, call };
}

/** With push off: each type listed once, kept across a reload, then all read. */
async function listed(at: At, gallant: Gallant) {
  const { page } = gallant;
  await openNotifications(page);
  const beforeEvents = await counted(page, LISTED);
  const raisedFor = await raised(at, gallant);
  await syncUntilListed(page, "summons_expiring");
  await syncUntilListed(page, "report_new");
  const onOpen = await counted(page, LISTED);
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
    afterReload,
    badge,
    badgeAfterRead,
    scans,
  };
  return { ...raisedFor, seen };
}

async function preferred(page: Page) {
  await setType(page, "role", "off");
  await setType(page, "summons_expiring", "quiet");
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
    label: "later",
  });
  const eventWake = await wakeOf(push, "summons");
  await push.tick();
  const clockWake = await wakeOf(push, "summons_expiring");
  const quietShown = await deliverWake(
    page,
    clockWake.body,
    "summons_expiring",
  );
  const loudShown = await deliverWake(page, eventWake.body, "summons");
  return { devices, quietShown, loudShown };
}

async function onDevice(
  browser: Browser,
  at: At,
  options: Options,
  push: LocalPush,
) {
  const gallant = await joined(browser, at, options, PEOPLE.gallant);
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
