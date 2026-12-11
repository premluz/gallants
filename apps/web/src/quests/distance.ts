// Distances between coarse cells (ADR-013): centre to centre, whole kilometres. No
// precise point enters, so a distance says no more than the two cells do.
import { cellCenter, distanceKm } from "@gallants/protocol";

export function kmBetween(from: string, cell: string): number {
  return Math.round(distanceKm(cellCenter(from), cellCenter(cell)));
}
