// A Muster's calendar file (RFC 5545; ADR-026, decision 10). Times are written in UTC,
// which needs no VTIMEZONE block; the Muster's own zone is shown on the page. The
// exact place goes in only when this device may show it.
import type { QuestItem } from "../store/questMessages.ts";

const CRLF = "\r\n";
/** RFC 5545, 3.1: lines are folded at 75 octets, continuing with one space. */
const MAX_OCTETS = 75;
const ENCODER = new TextEncoder();
const PRODUCT = "-//Gallants//Musters//EN";
const UID_DOMAIN = "gallants.invalid";

/** RFC 5545, 3.3.11: backslash, semicolon, comma and line breaks are escaped. */
export function escapeText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Folds at whole characters, so a multi-byte character is never split. */
export function foldLine(line: string): string {
  const parts: string[] = [];
  let current = "";
  let octets = 0;
  for (const char of line) {
    const size = ENCODER.encode(char).length;
    // A continuation line's leading space counts towards its 75.
    const limit = parts.length === 0 ? MAX_OCTETS : MAX_OCTETS - 1;
    if (octets + size > limit) {
      parts.push(current);
      current = "";
      octets = 0;
    }
    current += char;
    octets += size;
  }
  parts.push(current);
  return parts.join(`${CRLF} `);
}

/** 20261211T090000Z: RFC 5545's UTC form of a date-time. */
export function utcStamp(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
}

export function musterCalendar(muster: QuestItem, now: number): string {
  if (muster.kind !== "muster" || muster.starts === null) {
    throw new Error("calendar: only a Muster with a start has a calendar file");
  }
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:${PRODUCT}`,
    "BEGIN:VEVENT",
    `UID:${muster.entity}@${UID_DOMAIN}`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${utcStamp(muster.starts)}`,
    ...(muster.ends === null ? [] : [`DTEND:${utcStamp(muster.ends)}`]),
    `SUMMARY:${escapeText(muster.title)}`,
    `DESCRIPTION:${escapeText(muster.description)}`,
    ...(muster.place === null
      ? []
      : [`LOCATION:${escapeText(muster.place.address)}`]),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join(CRLF) + CRLF;
}

/** A link target that downloads the file without a server. */
export function calendarHref(ics: string): string {
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}
