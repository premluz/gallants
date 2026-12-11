// The composer's warning (REQ-100): a post that seems to hold a phone number or a
// street address is flagged before it is kept. A heuristic that warns, never blocks;
// the words it looks for are English until REQ-141 brings translation files.

/** Seven or more digits, allowing the spaces, dots, dashes and brackets of a number. */
const PHONE = /\+?\d(?:[\s().-]*\d){6,}/;
const STREET_WORDS = [
  "street",
  "st",
  "road",
  "rd",
  "lane",
  "ln",
  "avenue",
  "ave",
  "drive",
  "close",
  "court",
  "way",
  "square",
  "flat",
  "apartment",
];
/** A house number, then within a few words a street word. */
const ADDRESS = new RegExp(
  `\\b\\d+[a-z]?\\b(?:\\s+[\\p{L}'-]+){0,3}\\s+(?:${STREET_WORDS.join("|")})\\b`,
  "iu",
);

export type ContactHint = "phone" | "address";

export function contactHint(text: string): ContactHint | null {
  if (PHONE.test(text)) return "phone";
  if (ADDRESS.test(text)) return "address";
  return null;
}
