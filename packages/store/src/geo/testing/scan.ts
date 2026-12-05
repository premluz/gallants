import { AREA_PRECISION } from "@gallants/protocol";

/** Keys that would carry a position; none may appear in a member response. */
const POSITION_KEYS = new Set([
  "lat",
  "lon",
  "lng",
  "latitude",
  "longitude",
  "point",
]);
const GEOHASH = /^[0-9b-hjkmnp-z]+$/;

/**
 * TEST-027 in miniature: walks every value in the responses and lists anything that
 * could place a member more precisely than a cell. An empty list is a pass.
 */
export function scanForPositions(responses: unknown): string[] {
  const findings: string[] = [];
  const walk = (value: unknown, path: string): void => {
    if (Array.isArray(value)) {
      for (const [i, item] of value.entries()) walk(item, `${path}[${i}]`);
      return;
    }
    if (typeof value === "object" && value !== null) {
      for (const [key, inner] of Object.entries(value)) {
        if (POSITION_KEYS.has(key))
          findings.push(`${path}.${key} is a position field`);
        walk(inner, `${path}.${key}`);
      }
      return;
    }
    if (
      typeof value === "string" &&
      GEOHASH.test(value) &&
      value.length > AREA_PRECISION
    ) {
      findings.push(
        `${path} looks like a cell finer than ${AREA_PRECISION} characters`,
      );
    }
    if (typeof value === "number" && !Number.isInteger(value)) {
      findings.push(
        `${path} is a fractional number that could be a coordinate`,
      );
    }
  };
  walk(responses, "$");
  return findings;
}
