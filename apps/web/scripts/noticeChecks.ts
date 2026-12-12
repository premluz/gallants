// What TEST-024 expects of the notifications run; empty when it passed.
import type { NotificationType } from "@gallants/protocol";
import { PUSH_TEXT, PUSH_TITLE } from "../src/notices/pushText.ts";
import { CLOCK_WAKE, LISTED, type NoticeEvidence } from "./noticeFlows.ts";

type Check = [boolean, string];
const WAKE_KEYS = "n,t";
const NONCE = /^[0-9a-f]{32}$/;
/**
 * The types the run raises more than once: Gallant status and a role for each of two
 * grants; a Report behind each of two Calls; a Summons confirmed, one about to expire
 * and one withdrawn.
 */
const TIMES: Readonly<Partial<Record<NotificationType, number>>> = {
  role: 4,
  report_new: 2,
  summons: 3,
};

function isBareWake(body: string): boolean {
  const wake: unknown = JSON.parse(body);
  if (typeof wake !== "object" || wake === null) return false;
  const n = "n" in wake ? wake.n : null;
  return (
    Object.keys(wake).sort().join() === WAKE_KEYS &&
    typeof n === "string" &&
    NONCE.test(n)
  );
}

function listChecks(run: NoticeEvidence): Check[] {
  const once = (counts: Record<string, number>, type: string, times: number) =>
    (counts[type] ?? 0) - (run.beforeEvents[type] ?? 0) === times;
  return [
    ...LISTED.map((type): Check => {
      const times = TIMES[type] ?? 1;
      return [
        once(run.onOpen, type, times) && once(run.afterReload, type, times),
        `"${type}" was not listed exactly ${times} times, push off and after a reload`,
      ];
    }),
    [/\d/.test(run.badge), "the tab showed no unread count"],
    [!/\d/.test(run.badgeAfterRead), "the unread count stayed after reading"],
    [run.roleWhenOff === 0, "a type set off was still listed"],
    [
      run.quietHours !== null,
      "quiet hours were not kept for the service worker",
    ],
  ];
}

function pushChecks(run: NoticeEvidence): Check[] {
  const ids = new Set(run.devices.map((d) => d.device));
  const personas = new Set(run.devices.map((d) => d.persona));
  const exposed = run.bodies.some((body) => body.includes(run.gallant));
  return [
    [
      ids.size === 1 && personas.size === 2,
      "push did not register both personas as one device",
    ],
    [
      run.devices.every((d) => !d.types.includes("role")),
      "a type off everywhere may still wake",
    ],
    [
      run.bodies.length > 0 && run.bodies.every(isBareWake),
      "a wake carried more than a type and a nonce",
    ],
    [!exposed, "a wake named the persona"],
    [
      run.quietShown.body === PUSH_TEXT[CLOCK_WAKE] &&
        run.quietShown.title === PUSH_TITLE,
      "the worker did not show the fixed text for the clocked wake",
    ],
    [run.quietShown.silent === true, "a wake of a quiet type was not silent"],
    [
      run.loudShown.body === PUSH_TEXT.summons &&
        run.loudShown.silent === false,
      "an ordinary wake was silent or wrong",
    ],
    [
      run.scans.every((scan) => scan.violations.length === 0),
      "WCAG violations on the notifications tab",
    ],
  ];
}

export function noticeProblems(run: NoticeEvidence): string[] {
  return [...listChecks(run), ...pushChecks(run)]
    .filter(([ok]) => !ok)
    .map(([, problem]) => problem);
}
