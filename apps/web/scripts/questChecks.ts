// What the Quest evidence must show (TEST-018, the Muster case of TEST-026); empty
// when the run passed.
import { QUEST_COPY } from "../src/quests/questCopy.ts";
import type { QuestEvidence } from "./questFlows.ts";
import { TITLES } from "./questHarness.ts";
import { ADDRESS } from "./questPages.ts";

/** The Quests screen, in four appearances. */
const SCANNED = 4;
const EVERY_TITLE = Object.values(TITLES).length;
const LAST_PLACE_TAKEN = QUEST_COPY.places(1, 1);
const ONE_WAITING = QUEST_COPY.waitingCount(1);

type Check = [boolean, string];

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((title, at) => title === b[at]);

function searchChecks(evidence: QuestEvidence): Check[] {
  const { all, filtered } = evidence;
  return [
    [
      all.keep.length === EVERY_TITLE && all.keep.at(-1) === TITLES.far,
      "the Keep did not rank every listing, the far one last",
    ],
    [
      same(all.device, all.keep) && same(all.list, all.keep),
      "unfiltered, the device's grid or list did not order as the Keep did",
    ],
    [
      filtered.keep.length > 0 &&
        !filtered.keep.includes(TITLES.proposed) &&
        !filtered.keep.includes(TITLES.muster),
      "the Quest and places filters did not narrow the Keep's search",
    ],
    [
      same(filtered.device, filtered.keep) &&
        same(filtered.list, filtered.keep),
      "filtered from the address, the device did not order as the Keep did",
    ],
    [
      filtered.hash.includes("kind=quest") &&
        filtered.hash.includes("places=yes"),
      "the filters were not kept in the address",
    ],
  ];
}

function flowChecks(evidence: QuestEvidence): Check[] {
  const { proposal, joins, onKeep, offline } = evidence;
  return [
    [proposal.awaiting > 0, "the proposal was not shown waiting for a Steward"],
    [
      joins.join() === "place,waiting",
      "with one place, the first did not hold it and the second did not wait",
    ],
    [
      onKeep.joined === 2 && onKeep.published === EVERY_TITLE,
      "the Keep does not hold both joins and every publication",
    ],
    [
      offline.length === EVERY_TITLE,
      "offline, the device did not show every listing",
    ],
  ];
}

function musterChecks(evidence: QuestEvidence): Check[] {
  const { offline, after } = evidence.muster;
  const seats = after.map((view) => view.seat);
  const holder = after.find((view) => view.seat === "place");
  const waiter = after.find((view) => view.seat === "waiting");
  return [
    [
      offline.every((seat) => seat === "place"),
      "offline, each device did not show its own answer holding the place",
    ],
    [
      [...seats].sort().join() === "place,waiting",
      "after sync, the two devices did not agree on one winner",
    ],
    [
      evidence.stewardSees.includes(LAST_PLACE_TAKEN) &&
        evidence.stewardSees.includes(ONE_WAITING),
      "the Steward's device did not show the same place taken and one waiting",
    ],
    [
      holder?.address === 1 && waiter?.address === 0,
      "the exact place was not shown to the holder alone",
    ],
    [
      holder?.calendar.includes("BEGIN:VCALENDAR") === true &&
        holder.calendar.includes(`LOCATION:${ADDRESS}`) &&
        waiter?.calendar.includes("LOCATION") === false,
      "the calendar file did not carry the place for the holder alone",
    ],
    [evidence.onKeep.placed === 1, "the Keep does not hold the Muster's place"],
  ];
}

export function questProblems(evidence: QuestEvidence): string[] {
  const checks: Check[] = [
    ...searchChecks(evidence),
    ...flowChecks(evidence),
    ...musterChecks(evidence),
    [
      evidence.scans.length === SCANNED &&
        evidence.scans.every((scan) => scan.violations.length === 0),
      "WCAG violations on the Quests screen, or an appearance not scanned",
    ],
  ];
  return checks.filter(([holds]) => !holds).map(([, problem]) => problem);
}
