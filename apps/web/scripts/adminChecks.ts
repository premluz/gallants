// What TEST-021 expects of the administration run; empty when it passed.
import type { AdminEvidence } from "./adminFlows.ts";
import { LOGGED, RULES } from "./auditPages.ts";
import { SKILL } from "./keepPages.ts";

type Check = [boolean, string];

const clean = (scans: { violations: unknown[] }[]) =>
  scans.length > 0 && scans.every((scan) => scan.violations.length === 0);

function keepChecks(keep: AdminEvidence["keep"]): Check[] {
  return [
    [keep.versionShown > 0, "the Keep console showed no version"],
    [keep.hostedBefore > 0, "the Keep console listed no hosted Circle"],
    [keep.approvalWaited === 1, "the approval did not wait for a sync"],
    [keep.skillWaited === 1, "the skill entry did not wait for a sync"],
    [keep.onKeep.recognized === "fellowship", "the Keep holds no approval"],
    [keep.approvedHosted === 1, "the status did not list the approved Circle"],
    [
      keep.onKeep.skill?.label === SKILL.label &&
        keep.onKeep.skill.regulated === "yes",
      "the Keep holds no skill entry",
    ],
    [clean(keep.scans), "WCAG violations on the Keep console"],
  ];
}

function auditChecks(audit: AdminEvidence["audit"]): Check[] {
  return [
    ...LOGGED.map(
      (name): Check => [
        (audit.logged[name] ?? 0) > 0,
        `the audit log shows no "${name}"`,
      ],
    ),
    [audit.exportedLines > 0, "the export is empty"],
    [audit.exportHasRules, "the export lacks the changed Charter"],
    [audit.fewerShown > 0, "the overview showed no hidden small count"],
    [clean(audit.scans), "WCAG violations on the audit log"],
  ];
}

export function adminProblems(admin: AdminEvidence): string[] {
  const checks: Check[] = [
    [admin.chapter.rules === RULES, "the Keep holds no changed Charter"],
    [
      admin.chapter.statuses[0] === "member",
      "the first invited person is no member",
    ],
    [admin.chapter.removed[1] === true, "the Keep holds no removal"],
    [admin.moderation.lifted === 1, "the author never saw the appeal decided"],
    [clean(admin.moderation.scans), "WCAG violations on moderation"],
    ...keepChecks(admin.keep),
    ...auditChecks(admin.audit),
  ];
  return checks.filter(([holds]) => !holds).map(([, problem]) => problem);
}
