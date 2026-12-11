/** Geohash cells (ADR-013): a profile's area is one cell, never a point. */

const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";
const BITS_PER_CHAR = 5;
const MAX_LAT = 90;
const MAX_LON = 180;

/** About 5 km: the precision ADR-013 stores for a profile's area. */
export const AREA_PRECISION = 5;

/** About 5 m: a Muster's exact place, kept for those going (ADR-026, decision 7). */
export const PLACE_PRECISION = 9;

function isCellUpTo(value: unknown, precision: number): boolean {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= precision &&
    [...value].every((char) => BASE32.includes(char))
  );
}

/** A cell no finer than the stored area precision, as public notices carry (ADR-025). */
export function isCoarseCell(value: unknown): boolean {
  return isCellUpTo(value, AREA_PRECISION);
}

export function isPlaceCell(value: unknown): boolean {
  return isCellUpTo(value, PLACE_PRECISION);
}

export type Point = { lat: number; lon: number };
export type Bounds = {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
};

export function encodeCell(point: Point, precision: number): string {
  let lat: [number, number] = [-MAX_LAT, MAX_LAT];
  let lon: [number, number] = [-MAX_LON, MAX_LON];
  let cell = "";
  let bits = 0;
  let value = 0;
  let even = true;
  while (cell.length < precision) {
    const range = even ? lon : lat;
    const coordinate = even ? point.lon : point.lat;
    const mid = (range[0] + range[1]) / 2;
    value <<= 1;
    if (coordinate >= mid) {
      value |= 1;
      range[0] = mid;
    } else {
      range[1] = mid;
    }
    if (even) lon = range;
    else lat = range;
    even = !even;
    bits += 1;
    if (bits === BITS_PER_CHAR) {
      cell += BASE32.charAt(value);
      bits = 0;
      value = 0;
    }
  }
  return cell;
}

export function cellBounds(cell: string): Bounds {
  const lat: [number, number] = [-MAX_LAT, MAX_LAT];
  const lon: [number, number] = [-MAX_LON, MAX_LON];
  let even = true;
  for (const char of cell) {
    const value = BASE32.indexOf(char);
    if (value < 0) throw new Error(`${cell} is not a geohash cell`);
    for (let bit = BITS_PER_CHAR - 1; bit >= 0; bit -= 1) {
      const range = even ? lon : lat;
      const mid = (range[0] + range[1]) / 2;
      if ((value >> bit) & 1) range[0] = mid;
      else range[1] = mid;
      even = !even;
    }
  }
  return { minLat: lat[0], maxLat: lat[1], minLon: lon[0], maxLon: lon[1] };
}

export function cellCenter(cell: string): Point {
  const b = cellBounds(cell);
  return { lat: (b.minLat + b.maxLat) / 2, lon: (b.minLon + b.maxLon) / 2 };
}

function wrapLon(lon: number): number {
  return (
    ((((lon + MAX_LON) % (2 * MAX_LON)) + 2 * MAX_LON) % (2 * MAX_LON)) -
    MAX_LON
  );
}

/** The up to eight cells touching this one, at the same precision. */
export function neighborCells(cell: string): string[] {
  const b = cellBounds(cell);
  const height = b.maxLat - b.minLat;
  const width = b.maxLon - b.minLon;
  const center = cellCenter(cell);
  const found = new Set<string>();
  for (const dLat of [-1, 0, 1]) {
    for (const dLon of [-1, 0, 1]) {
      const lat = center.lat + dLat * height;
      if ((dLat === 0 && dLon === 0) || Math.abs(lat) > MAX_LAT) continue;
      found.add(
        encodeCell(
          { lat, lon: wrapLon(center.lon + dLon * width) },
          cell.length,
        ),
      );
    }
  }
  found.delete(cell);
  return [...found];
}
