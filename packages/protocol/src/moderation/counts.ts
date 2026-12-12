// Overview figures never show a small count (REQ-132; ADR-028, decision 14). The
// device and the Keep both show counts through this one function.

/** The smallest count shown as it is. */
export const SMALLEST_SHOWN = 5;

export type ShownCount = number | "fewer_than_5";

export function shownCount(count: number): ShownCount {
  if (!Number.isSafeInteger(count) || count < 0) {
    throw new RangeError(`a count must be a whole number, not ${count}`);
  }
  return count < SMALLEST_SHOWN ? "fewer_than_5" : count;
}
