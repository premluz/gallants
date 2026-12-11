// What the Chronicle evidence must show (TEST-017); empty when the run passed.
import type { ChronicleEvidence } from "./chronicleFlows.ts";
import { NEWS } from "./chronicleHarness.ts";

/** The notice's fields: the protocol's allowance, and the salt every event carries. */
const NOTICE_FIELDS = ["about", "cell", "count", "craft", "salt"];
/** The feed's own text, in four appearances. */
const SCANNED = 4;
const NEWEST_FIRST = [NEWS.chapter, NEWS.order, NEWS.old];

type Check = [boolean, string];

function feedChecks(evidence: ChronicleEvidence): Check[] {
  const { squire, offline } = evidence;
  return [
    [
      squire.feedOrder.join() === NEWEST_FIRST.join(),
      "a Squire's feed did not show the Chapter's, the Order's and the old news newest first",
    ],
    [squire.composers === 0, "a Squire was offered a composer"],
    [squire.notices === 1, "the Call notice was not shown once in the feed"],
    [
      Object.values(offline.counts).every((count) => count === 1),
      "offline, a post was not readable exactly once, the old news included",
    ],
    [offline.notices === 1, "offline, the notice was not readable"],
  ];
}

function keepChecks(evidence: ChronicleEvidence): Check[] {
  const { kept, deleted, notices } = evidence;
  return [
    [kept.mediaNames === 1, "the Keep did not accept the post with one image"],
    [
      kept.reactionsOnOrderNews === 1,
      "the Keep holds no reaction to the Order's news",
    ],
    [kept.planted, "the photo was not planted with a location"],
    [kept.image.served, "the image was not on the Keep before the post"],
    [
      !kept.image.hasExif && !kept.image.hasGps,
      "the image on the Keep still holds EXIF or location bytes",
    ],
    [kept.image.withinLimit, "the image on the Keep is larger than the limit"],
    [deleted.tombstones === 1, "the deleted post left no marker"],
    [deleted.wordsShown === 0, "the deleted words are still shown"],
    [deleted.redactionOnKeep === 1, "the Keep holds no redaction of the post"],
    [
      notices.length === 1 &&
        notices.every((fields) => fields.join() === NOTICE_FIELDS.join()),
      "a notice holds more than about, craft, cell, count and salt",
    ],
  ];
}

export function chronicleProblems(evidence: ChronicleEvidence): string[] {
  const { scans } = evidence;
  const checks: Check[] = [
    ...feedChecks(evidence),
    ...keepChecks(evidence),
    [
      scans.length === SCANNED,
      "the Chronicle was not scanned in every appearance",
    ],
    [
      scans.every((scan) => scan.violations.length === 0),
      "WCAG violations on the Chronicle",
    ],
  ];
  return checks.filter(([holds]) => !holds).map(([, problem]) => problem);
}
