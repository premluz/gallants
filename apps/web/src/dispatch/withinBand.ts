// A Marshal's filter by distance (REQ-086, SPEC-009): how far from the Call's area to
// look. A member's own travel radius already left out whoever the Call is beyond; this
// narrows what is left. Distance is between coarse cells, never between addresses.
import { BAND, type Band, type Candidate } from "@gallants/protocol";

export const FARTHEST: readonly Band[] = [
  BAND.sameCell,
  BAND.neighbor,
  BAND.further,
];
/** No filter: every band is within the furthest. */
export const ANY_DISTANCE: Band = BAND.further;

export function bandOf(value: string | null): Band | null {
  return FARTHEST.find((band) => String(band) === value) ?? null;
}

/** The candidates no further than `farthest`, in the order they were ranked. */
export function withinBand(
  candidates: readonly Candidate[],
  farthest: Band,
): Candidate[] {
  return candidates.filter((candidate) => candidate.band <= farthest);
}
