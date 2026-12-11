// TEST-017 in browsers against a Keep (TASK-058): the Chronicle shows the Order's and
// the Chapter's news newest first, a Squire is offered no composer, a Steward posts
// with a photo, edits, reacts and deletes, and the Keep holds what was sent. Posting
// is played by a Steward: the helpers can make one, and a Steward may write news and
// member posts alike.
import { MAX_IMAGE_BYTES } from "@gallants/protocol";
import type { Browser, Page } from "playwright";
import { NEWS, OLD_DAYS, seedChronicle } from "./chronicleHarness.ts";
import {
  fieldsOf,
  isEditTo,
  isNotice,
  isRedactionOf,
  isThanksToOrderNews,
  mediaOf,
  orderReads,
  publishedWith,
  untilLog,
} from "./chronicleLog.ts";
import {
  COMPOSER,
  chronicleSync,
  chronicleWith,
  edit,
  feedOrder,
  POST_A,
  POST_A_EDITED,
  POST_B,
  postOf,
  shown,
  TOMBSTONE,
  tab,
  thank,
  write,
} from "./chroniclePages.ts";
import { GPS_TEXT, imageOnKeep, photoWithLocation } from "./chroniclePhoto.ts";
import { type At, button, joined } from "./dispatchPages.ts";
import { grantWithStatus } from "./intakeHarness.ts";
import { wardenReads } from "./reportHarness.ts";
import { scanOpenPage } from "./screenScans.ts";

const SQUIRE = "Wilma Haverford";
const STEWARD = "Corin Ashdown";

type Options = { viewport: { width: number; height: number }; tags: string[] };

async function squireReads(browser: Browser, at: At, options: Options) {
  const squire = await joined(browser, at, options, SQUIRE);
  const { page } = squire;
  await chronicleWith(page, shown(page, NEWS.old));
  // The Order's news comes once this persona, now a member, reads the Order's scope.
  await chronicleWith(page, shown(page, NEWS.order));
  const evidence = {
    feedOrder: await feedOrder(page),
    composers: await page.getByRole("heading", { name: COMPOSER }).count(),
    notices: await page.getByText("Gallants wanted").count(),
  };
  await squire.close();
  return evidence;
}

/** After a sync the Keep holds the post with one image, the edit and the reaction. */
async function keepHolds(page: Page, keep: string, planted: Buffer) {
  await chronicleSync(page);
  const chapter = await untilLog(
    () => wardenReads(keep),
    (events) =>
      events.some(
        isEditTo(
          events.find(publishedWith(POST_A))?.header.entity ?? "",
          POST_A_EDITED,
        ),
      ),
  );
  const post = chapter.find(publishedWith(POST_A));
  const media = post === undefined ? [] : mediaOf(post);
  const reactions = await untilLog(
    () => orderReads(keep),
    (events) => events.some(isThanksToOrderNews),
  );
  const [name] = media;
  const image = name === undefined ? null : await imageOnKeep(keep, name);
  return {
    mediaNames: media.length,
    reactionsOnOrderNews: reactions.filter(isThanksToOrderNews).length,
    planted: planted.includes(GPS_TEXT),
    image: {
      served: image !== null,
      hasExif: image?.includes("Exif") ?? false,
      hasGps: image?.includes("GPS") ?? false,
      withinLimit: image !== null && image.length <= MAX_IMAGE_BYTES,
    },
  };
}

async function deletion(page: Page, keep: string) {
  await write(page, POST_B, undefined);
  await chronicleSync(page);
  const sentEvents = await untilLog(
    () => wardenReads(keep),
    (events) => events.some(publishedWith(POST_B)),
  );
  const target = sentEvents.find(publishedWith(POST_B));
  if (target === undefined)
    throw new Error("the post to delete never reached the Keep");
  await button(postOf(page, POST_B), "Delete").click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await shown(page, TOMBSTONE).waitFor();
  const tombstones = await shown(page, TOMBSTONE).count();
  await chronicleSync(page);
  const after = await untilLog(
    () => wardenReads(keep),
    (events) => events.some(isRedactionOf(target.id)),
  );
  const stored = after.find((event) => event.id === target.id);
  return {
    tombstones,
    wordsShown: await shown(page, POST_B).count(),
    redactionOnKeep: after.filter(isRedactionOf(target.id)).length,
    wordsOnKeep: stored?.payload === null ? 0 : 1,
  };
}

async function readsOffline(page: Page) {
  await page.context().setOffline(true);
  await page.reload();
  await tab(page, "Chronicle").click();
  await shown(page, NEWS.old).waitFor();
  const counts: Record<string, number> = {};
  for (const body of [...Object.values(NEWS), POST_A_EDITED]) {
    counts[body] = await shown(page, body).count();
  }
  const notices = await page.getByText("Gallants wanted").count();
  await page.context().setOffline(false);
  return { counts, notices };
}

async function stewardPosts(browser: Browser, at: At, options: Options) {
  const steward = await joined(browser, at, options, STEWARD);
  const { page } = steward;
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await grantWithStatus(at.keep, steward.me, "steward");
  // The grant, the Order's news and the Chapter's news can arrive in separate passes.
  await chronicleWith(page, shown(page, NEWS.order));
  await chronicleWith(page, shown(page, NEWS.old));
  await chronicleWith(page, page.getByRole("heading", { name: COMPOSER }));
  const planted = await photoWithLocation(page);
  await write(page, POST_A, planted);
  await edit(page);
  await thank(page);
  const kept = await keepHolds(page, at.keep, planted);
  const deleted = await deletion(page, at.keep);
  const scans = await scanOpenPage(page, "Chronicle feed");
  const offline = await readsOffline(page);
  await steward.close();
  return { kept, deleted, scans, offline };
}

export async function chronicleEvidence(
  browser: Browser,
  at: At,
  options: Options,
) {
  await seedChronicle(at.keep);
  const squire = await squireReads(browser, at, options);
  const posted = await stewardPosts(browser, at, options);
  const notices = (await wardenReads(at.keep)).filter(isNotice).map(fieldsOf);
  return { role: "steward", oldNewsDays: OLD_DAYS, squire, ...posted, notices };
}

export type ChronicleEvidence = Awaited<ReturnType<typeof chronicleEvidence>>;
