// TEST-021 in browsers against a Keep (TASK-068): a Steward changes the Charter, makes
// one invite for two people and removes one of them; a flag goes through a sanction to
// a reviewed appeal; a Seneschal uses the Keep console; and the Steward's audit log
// shows each action, the export holds the Charter, and the overview hides small counts.
import type { Browser } from "playwright";
import {
  chapterOnKeep,
  freshCode,
  makeSeneschal,
  orderOnKeep,
} from "./adminHarness.ts";
import { bulkInvite, editSettings, removeMember } from "./adminPages.ts";
import { auditEvidence, RULES } from "./auditPages.ts";
import { chronicleWith } from "./chroniclePages.ts";
import { device } from "./circleFlows.ts";
import { type At, joined, type Member } from "./dispatchPages.ts";
import { grantWithStatus } from "./intakeHarness.ts";
import {
  addSkill,
  approve,
  openConsole,
  readStatus,
  SKILL,
} from "./keepPages.ts";
import {
  appeal,
  flagPost,
  impose,
  lift,
  post,
  seesLifted,
} from "./moderationPages.ts";
import { joinNamed } from "./rosterFlows.ts";
import { scanOpenPage } from "./screenScans.ts";

// Invented people, like every name in the fixtures.
const PEOPLE = {
  steward: "Wilhelmina Aster",
  reviewer: "Corin Vale",
  author: "Tobiah Reed",
  removed: "Jory Penn",
  seneschal: "Odile Marchant",
} as const;
const INVITE_USES = 2;

type Options = { viewport: { width: number; height: number }; tags: string[] };

async function invited(
  browser: Browser,
  at: At,
  options: Options,
  name: string,
) {
  const { context, page } = await device(browser, at.url, options);
  const me = await joinNamed(page, at, name);
  return { page, me, close: () => context.close() };
}

async function stewarding(browser: Browser, at: At, options: Options) {
  const steward = await joined(browser, at, options, PEOPLE.steward);
  await grantWithStatus(at.keep, steward.me, "steward");
  const reviewer = await joined(browser, at, options, PEOPLE.reviewer);
  await grantWithStatus(at.keep, reviewer.me, "steward");
  await editSettings(steward.page, RULES);
  const code = await bulkInvite(steward.page, INVITE_USES);
  const viaCode = { ...at, invite: code };
  const author = await invited(browser, viaCode, options, PEOPLE.author);
  const removed = await invited(browser, viaCode, options, PEOPLE.removed);
  await removeMember(steward.page, removed.me);
  await removed.close();
  const chapter = await chapterOnKeep(at.keep, [author.me, removed.me]);
  return { steward, reviewer, author, chapter };
}

async function moderated(steward: Member, reviewer: Member, author: Member) {
  await chronicleWith(
    author.page,
    author.page.getByRole("combobox", { name: "Where" }),
  );
  await post(author.page);
  await flagPost(reviewer.page);
  await impose(steward.page);
  await appeal(author.page);
  await lift(reviewer.page);
  return {
    lifted: await seesLifted(author.page),
    scans: await scanOpenPage(reviewer.page, "Moderation"),
  };
}

async function keepConsole(browser: Browser, at: At, options: Options) {
  const seneschal = await joined(browser, at, options, PEOPLE.seneschal);
  await makeSeneschal(at.keep, seneschal.me);
  await openConsole(seneschal.page);
  const before = await readStatus(seneschal.page);
  const { code, scope } = freshCode();
  const approvalWaited = await approve(seneschal.page, code);
  const skillWaited = await addSkill(seneschal.page);
  const after = await readStatus(seneschal.page);
  const scans = await scanOpenPage(seneschal.page, "Keep");
  await seneschal.close();
  return {
    hostedBefore: before.hosted.length,
    versionShown: before.version,
    approvedHosted: after.hosted.filter((row) => row.includes(scope)).length,
    approvalWaited,
    skillWaited,
    onKeep: await orderOnKeep(at.keep, scope, SKILL.key),
    scans,
  };
}

export async function adminEvidence(
  browser: Browser,
  at: At,
  options: Options,
) {
  const { steward, reviewer, author, chapter } = await stewarding(
    browser,
    at,
    options,
  );
  const moderation = await moderated(steward, reviewer, author);
  const keep = await keepConsole(browser, at, options);
  const audit = await auditEvidence(steward.page);
  for (const member of [steward, reviewer, author]) await member.close();
  return {
    chapter,
    moderation,
    keep,
    audit,
  };
}

export type AdminEvidence = Awaited<ReturnType<typeof adminEvidence>>;
