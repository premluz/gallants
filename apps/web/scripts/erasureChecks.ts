// What TEST-025's account deletion must show (ADR-034, decisions 1 to 6).
import type { erasureEvidence } from "./erasureFlows.ts";

type Run = Awaited<ReturnType<typeof erasureEvidence>>;

export function erasureProblems(run: Run): string[] {
  const checks: [boolean, string][] = [
    [
      run.before.withAlias > run.start.withAlias,
      "the Keep never held the coat of arms",
    ],
    [
      run.before.pushDevices === run.start.pushDevices + 2,
      "push was not registered for both personas",
    ],
    [
      run.waiting.waitingOffline === 1,
      "offline, the device did not say it waits",
    ],
    [
      run.waiting.tabsWhileWaiting === 0,
      "the app was still open while waiting",
    ],
    [run.waiting.violations.length === 0, "the waiting screen has violations"],
    [run.isKeptWhileOffline, "the Keep lost the payload before it was reached"],
    [run.wiped.accountAfterReload === 0, "the device still shows the account"],
    [run.wiped.databasesLeft === 0, "the device still holds a database"],
    [
      run.after.withAlias === run.start.withAlias,
      "the Keep still holds the coat of arms",
    ],
    [run.after.tombstones > run.before.tombstones, "no tombstone was left"],
    [run.after.areTombstonesValid, "a tombstone does not verify"],
    [
      run.after.pushDevices === run.start.pushDevices,
      "the Keep still holds a push registration",
    ],
    [run.isBundleGone, "the Keep still holds the recovery bundle"],
    [run.aliasOnSecondDevice === 0, "the second device kept the coat of arms"],
  ];
  return checks.filter(([holds]) => !holds).map(([, problem]) => problem);
}
