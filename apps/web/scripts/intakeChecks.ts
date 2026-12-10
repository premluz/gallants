// What the intake evidence must show (TEST-014); empty when the run passed.
import type { IntakeEvidence } from "./intakeFlows.ts";

/** The queue and one Report under review, in four appearances. */
const SCANNED_PAGES = 8;
const STEPS_ON_KEEP = [
  "report.submitted",
  "report.review_started",
  "report.assessed",
  "report.qualified",
  "call.opened",
];
/** The copy as its reporter is served it: passed on, then withdrawn there. */
const STEPS_OF_COPY = ["report.submitted", "report.withdrawn"];

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((item, at) => item === b[at]);

export function intakeProblems(intake: IntakeEvidence): string[] {
  const { flagged, kept, scans } = intake;
  const checks: [boolean, string][] = [
    [
      flagged.first === 1 && flagged.repeat === 1,
      "a duplicate was not flagged in the queue",
    ],
    [
      intake.waiting.beforeGrant > 0 &&
        intake.waiting.shown === intake.waiting.onKeep,
      "a new Warden is not shown the Reports written before the grant",
    ],
    [intake.namesContact === 1, "the Report does not say why it is flagged"],
    [intake.isUrgentFirst, "the urgent Report is not first in the queue"],
    [intake.whileOffline === 1, "a Warden's step reached the Keep offline"],
    [
      same([...kept.types].sort(), [...STEPS_ON_KEEP].sort()),
      "the Keep does not hold the Warden's steps once each",
    ],
    [kept.assessedBy, "the assessment is not the Warden's"],
    [
      kept.isCallOfReportByWarden,
      "the Call does not name its Report and the Warden",
    ],
    [kept.isMergedIntoFirst, "the duplicate was not merged into the Report"],
    [
      same(intake.passedOn, STEPS_OF_COPY),
      "the status link did not follow the Report passed on",
    ],
    [
      scans.length === SCANNED_PAGES,
      "the console was not scanned in every appearance",
    ],
    [
      scans.every((scan) => scan.violations.length === 0),
      "WCAG violations on the intake console",
    ],
  ];
  return checks.filter(([holds]) => !holds).map(([, problem]) => problem);
}
