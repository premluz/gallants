import {
  type Bounds,
  cellBounds,
  encodeCell,
  neighborCells,
  type Point,
} from "./geohash.ts";

const EARTH_RADIUS_KM = 6371.0088;
const DEGREES_TO_RADIANS = Math.PI / 180;
const KM_PER_DEGREE_LAT = 111.32;

export function distanceKm(a: Point, b: Point): number {
  const dLat = (b.lat - a.lat) * DEGREES_TO_RADIANS;
  const dLon = (b.lon - a.lon) * DEGREES_TO_RADIANS;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * DEGREES_TO_RADIANS) *
      Math.cos(b.lat * DEGREES_TO_RADIANS) *
      Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/** The shortest distance from a point to anywhere in a cell: 0 inside it. */
export function distanceToCellKm(point: Point, cell: string): number {
  const b: Bounds = cellBounds(cell);
  return distanceKm(point, {
    lat: clamp(point.lat, b.minLat, b.maxLat),
    lon: clamp(point.lon, b.minLon, b.maxLon),
  });
}

/**
 * Every cell that some point within `radiusKm` of `center` falls in, by walking the
 * circle's bounding box one cell at a time. Feeds offline prefix and IN queries.
 */
export function cellsWithin(
  center: Point,
  radiusKm: number,
  precision: number,
): string[] {
  const home = cellBounds(encodeCell(center, precision));
  const stepLat = home.maxLat - home.minLat;
  const stepLon = home.maxLon - home.minLon;
  const spanLat = radiusKm / KM_PER_DEGREE_LAT;
  const spanLon =
    radiusKm / (KM_PER_DEGREE_LAT * Math.cos(center.lat * DEGREES_TO_RADIANS));
  const found = new Set<string>();
  for (
    let lat = center.lat - spanLat - stepLat;
    lat <= center.lat + spanLat + stepLat;
    lat += stepLat
  ) {
    for (
      let lon = center.lon - spanLon - stepLon;
      lon <= center.lon + spanLon + stepLon;
      lon += stepLon
    ) {
      const cell = encodeCell({ lat, lon }, precision);
      if (distanceToCellKm(center, cell) <= radiusKm) found.add(cell);
    }
  }
  return [...found].sort();
}

/** SPEC-009's distance bands: same cell, neighbouring cell, further. */
export const BAND = { sameCell: 0, neighbor: 1, further: 2 } as const;
export type Band = (typeof BAND)[keyof typeof BAND];

export function bandBetween(a: string, b: string): Band {
  if (a === b) return BAND.sameCell;
  return neighborCells(a).includes(b) ? BAND.neighbor : BAND.further;
}
