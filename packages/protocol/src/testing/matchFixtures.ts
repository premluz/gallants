// A roster and a Call for matching tests (ADR-023): invented members around one cell.
import { type MatchInput, matchGallants } from "../dispatch/matching.ts";
import type { RosterEntry } from "../dispatch/roster.ts";
import { cellCenter, encodeCell, neighborCells } from "../geo/geohash.ts";
import type { SummonsState } from "../reducers/summonsState.ts";
import { entityId } from "./fixtures.ts";

export const HERE = "u3h4g";
export const NEXT = neighborCells(HERE)[0] ?? "";
const center = cellCenter(HERE);
/** About 20 km north: beyond the neighbours, inside a 25 km radius. */
export const FAR = encodeCell(
  { lat: center.lat + 0.18, lon: center.lon },
  HERE.length,
);
export const CALL = entityId("m-call");
export const NOW = 1_800_000_000_000;
const TIME = { at: NOW, date: "2027-01-15", day: "fri" } as const;

export const member = (
  persona: string,
  fields: Record<string, string> = {},
  more: Partial<RosterEntry> = {},
): RosterEntry => ({
  persona,
  visor: "named",
  since: 0,
  isGallant: true,
  fields: { area: HERE, "craft:nursing": "capable", ...fields },
  confirmed: [],
  vouches: 0,
  deeds: 0,
  ...more,
});

const callFields = (fields: Record<string, string> = {}) => ({
  crafts: "nursing",
  cell: HERE,
  when: "now",
  sensitive: "no",
  ...fields,
});

export function match(
  roster: RosterEntry[],
  fields: Record<string, string> = {},
  more: Partial<MatchInput> = {},
) {
  return matchGallants({
    call: { entity: CALL, fields: callFields(fields) },
    roster,
    summonses: [],
    regulated: new Set(["nursing"]),
    time: TIME,
    ...more,
  });
}

export const summons = (
  subject: string,
  status: SummonsState["status"],
  call = entityId("m-earlier"),
  sent = NOW - 1,
): SummonsState => ({
  status,
  creator: "marshal",
  subject,
  removed: false,
  call,
  fellowship: null,
  summary: {},
  replyBy: 0,
  sent,
  turn: null,
  contact: null,
  brief: null,
  notes: [],
  doneNote: null,
  deed: null,
});
