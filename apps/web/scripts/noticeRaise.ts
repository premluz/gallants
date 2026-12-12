// What the TEST-024 run raises for its Gallant before the tab is opened (TASK-071):
// one event or one clocked condition for each notification type,
// played on the Keep by scripted members, and in the browser where only the Gallant's
// own key can sign.
import type { Hex } from "@gallants/protocol";
import { openMemberCallFor } from "./dispatchHarness.ts";
import type { At, Member } from "./dispatchPages.ts";
import { grantWithStatus } from "./intakeHarness.ts";
import {
  acceptSummons,
  answerMuster,
  askToJoin,
  writeReport,
} from "./noticeActs.ts";
import {
  editMusterOnKeep,
  hasAnswered,
  MUSTER_TITLE,
  musterOnKeep,
  urgentNewsOnKeep,
  warnOnKeep,
} from "./noticeCircle.ts";
import { admitOnKeep, fellowshipOnKeep, hasAsked } from "./noticeFellowship.ts";
import {
  confirmOnKeep,
  type Marshal,
  scriptedMarshal,
  summonOnKeep,
  summonsStatus,
  withdrawOnKeep,
} from "./noticeHarness.ts";
import { syncUntilListed } from "./noticePages.ts";
import { reportsOnKeep, wardenAsks } from "./reportHarness.ts";

// An invented Marshal and invented needs, like every name in the fixtures.
const MARSHAL = "Ambrose Tull";
const NEED = {
  waiting: "Invented errand for TEST-024 on Lantern Row",
  confirmed: "Invented lift for TEST-024 from Lantern Row",
  own: "Invented need for TEST-024 the Gallant reports",
} as const;
const QUESTION = "Invented question for TEST-024: which door?";
const MINUTE_MS = 60_000;
/** Inside the 15-minute warning, so the Summons is about to expire at once. */
const SOON_MS = 10 * MINUTE_MS;
export const LATER_MS = 120 * MINUTE_MS;
/** Past the 30 minutes after which an open Call nobody took is waiting. */
const OPENED_AGO_MS = 31 * MINUTE_MS;
export const SUMMONS = {
  soon: "soon",
  later: "later",
  confirmed: "confirmed",
  released: "released",
} as const;
/** Each grant of a role comes with one of Gallant status. */
const PER_GRANT = 2;

type Gallant = Member;
type Raised = { marshal: Marshal; call: Hex };

// A pull restarted by a change of standing is a baseline, like a first pull, so both
// roles are held and synced before anything is raised; raised earlier it is rightly
// not listed. One role at a time for the same reason: a second grant that lands while
// the pull restarts for the first is taken into that baseline.
async function standing(at: At, gallant: Gallant): Promise<Marshal> {
  const { page, me } = gallant;
  await grantWithStatus(at.keep, me, "warden");
  await syncUntilListed(page, "role", PER_GRANT);
  await grantWithStatus(at.keep, me, "marshal");
  await syncUntilListed(page, "role", 2 * PER_GRANT);
  return scriptedMarshal(at.keep, MARSHAL);
}

/** A Summons the Gallant accepts in the browser and the Marshal then confirms. */
async function answered(at: At, gallant: Gallant, marshal: Marshal) {
  const { keep } = at;
  const call = await openMemberCallFor(keep, at.warden, NEED.confirmed);
  await summonOnKeep(keep, marshal, {
    call,
    gallant: gallant.me,
    replyBy: Date.now() + LATER_MS,
    label: SUMMONS.confirmed,
  });
  await acceptSummons(
    gallant.page,
    async () =>
      (await summonsStatus(keep, marshal, SUMMONS.confirmed)) === "accepted",
  );
  await confirmOnKeep(keep, marshal, SUMMONS.confirmed);
}

/** A Call open for half an hour, a Summons to it about to expire, one withdrawn. */
async function waiting(at: At, gallant: Gallant, marshal: Marshal) {
  const { keep } = at;
  const opened = Date.now() - OPENED_AGO_MS;
  const call = await openMemberCallFor(keep, at.warden, NEED.waiting, opened);
  const to = { call, gallant: gallant.me };
  await summonOnKeep(keep, marshal, {
    ...to,
    replyBy: Date.now() + SOON_MS,
    label: SUMMONS.soon,
  });
  await summonOnKeep(keep, marshal, {
    ...to,
    replyBy: Date.now() + LATER_MS,
    label: SUMMONS.released,
  });
  await withdrawOnKeep(keep, marshal, SUMMONS.released);
  return call;
}

/** The Gallant's own Report asked about, a Muster they attend edited, news, a warning. */
async function inChapter(at: At, gallant: Gallant) {
  const { keep } = at;
  const { page, me } = gallant;
  await writeReport(
    page,
    NEED.own,
    async () => (await reportsOnKeep(keep, NEED.own)) > 0,
  );
  await wardenAsks(keep, at.warden, NEED.own, QUESTION);
  await musterOnKeep(keep);
  await answerMuster(page, MUSTER_TITLE, () => hasAnswered(keep, me));
  await editMusterOnKeep(keep);
  await urgentNewsOnKeep(keep);
  await warnOnKeep(keep, me);
}

/** The Gallant asks to join a Fellowship and its Steward admits them. */
async function admitted(at: At, gallant: Gallant) {
  const fellowship = await fellowshipOnKeep(at.keep);
  const { page, me } = gallant;
  await askToJoin(page, fellowship.code, () =>
    hasAsked(at.keep, fellowship, me),
  );
  await admitOnKeep(at.keep, fellowship, me);
}

export async function raised(at: At, gallant: Gallant): Promise<Raised> {
  const marshal = await standing(at, gallant);
  await answered(at, gallant, marshal);
  const call = await waiting(at, gallant, marshal);
  await inChapter(at, gallant);
  await admitted(at, gallant);
  return { marshal, call };
}
