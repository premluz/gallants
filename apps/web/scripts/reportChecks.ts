// What the Report evidence must show (TEST-013, and TEST-007's Report step); each
// list is empty when the run passed.
import { adminProblems } from "./adminChecks.ts";
import { chronicleProblems } from "./chronicleChecks.ts";
import { dispatchProblems } from "./dispatchEvidence.ts";
import { intakeProblems } from "./intakeChecks.ts";
import { noticeProblems } from "./noticeChecks.ts";
import { questProblems } from "./questChecks.ts";
import { MISSING_ANSWERS, type reportEvidence } from "./reportFlows.ts";
import { rosterProblems } from "./rosterFlows.ts";

/** The form and the status page, in four appearances. */
const SCANNED_PAGES = 8;

type Check = [boolean, string];

type ReportEvidence = Awaited<ReturnType<typeof reportEvidence>>;

function scanChecks(scans: ReportEvidence["appearances"]): Check[] {
  return [
    [
      scans.length === SCANNED_PAGES,
      "a Report page was not scanned in every appearance",
    ],
    [
      scans.every((scan) => scan.violations.length === 0),
      "WCAG violations in another appearance",
    ],
  ];
}

function memberChecks(member: ReportEvidence["member"]): Check[] {
  return [
    [member.emergencyNotice === 1, "the member saw no emergency notice"],
    [
      member.keptAfterReload === 1,
      "the offline Report did not survive a reload",
    ],
    [member.onKeepWhileOffline === 0, "the Report reached the Keep offline"],
    [member.onKeepAfterSync === 1, "the Report did not arrive on sync"],
    [member.onKeepAfterSecondSync === 1, "the Report arrived more than once"],
    [
      member.shownAfterSyncs === 1,
      "the member's device shows it other than once",
    ],
    [member.violations.length === 0, "WCAG violations on the member's form"],
  ];
}

/** What TEST-013 expects and the run did not show; empty when it passed. */
export function reportProblems(report: ReportEvidence): string[] {
  const { flood: flooded } = report;
  const checks: Check[] = [
    [report.notices.emergency === 1, "no emergency notice"],
    [report.notices.sensitive === 1, "no sensitive-detail warning"],
    [
      MISSING_ANSWERS.every(
        (message) => report.missingAnswersNamed[message] === 1,
      ),
      "a missing answer was not named exactly once",
    ],
    [report.isCodeInFragment, "the code is not in the fragment"],
    [report.requestsCarryingTheCode === 0, "a request carried the code"],
    [report.isQuestionShown, "the Warden's question was not shown"],
    [!report.canStillAct, "a withdrawn Report can still be acted on"],
    [
      report.stepsOnKeep.at(-1) === "report.withdrawn",
      "the Keep holds no withdrawal",
    ],
    [
      report.stepsOnKeep.includes("report.info_added"),
      "the Keep holds no answer",
    ],
    [flooded.accepted < flooded.sent, "the flood was not throttled"],
    [
      flooded.accepted + flooded.rateLimited === flooded.sent,
      "a flooded Report was refused for another reason",
    ],
    [flooded.rateLimited > 0, "no Report was rate limited"],
    [report.violations.length === 0, "WCAG violations"],
    ...scanChecks(report.appearances),
    ...memberChecks(report.member),
  ];
  return [
    ...checks.filter(([holds]) => !holds).map(([, problem]) => problem),
    ...intakeProblems(report.intake),
    ...rosterProblems(report.roster),
    ...dispatchProblems(report.dispatch),
    ...chronicleProblems(report.chronicle),
    ...questProblems(report.quests),
    ...adminProblems(report.admin),
    ...noticeProblems(report.noticeRun),
  ];
}
