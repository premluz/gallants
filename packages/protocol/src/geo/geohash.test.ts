import { expect, test } from "vitest";
import {
  BAND,
  bandBetween,
  cellsWithin,
  distanceKm,
  distanceToCellKm,
} from "./distance.ts";
import {
  cellBounds,
  cellCenter,
  encodeCell,
  neighborCells,
} from "./geohash.ts";

// Published reference values for geohash: 57.64911, 10.40744 encodes to u4pruydqqvj.
const JUTLAND = { lat: 57.64911, lon: 10.40744 };
const WARSAW = { lat: 52.2297, lon: 21.0122 };

test("encoding matches the published reference and nests by prefix", () => {
  expect(encodeCell(JUTLAND, 11)).toBe("u4pruydqqvj");
  expect(encodeCell(JUTLAND, 5)).toBe("u4pru");
});

test("a point lies inside the bounds of its own cell", () => {
  const b = cellBounds(encodeCell(WARSAW, 5));
  expect(WARSAW.lat).toBeGreaterThanOrEqual(b.minLat);
  expect(WARSAW.lat).toBeLessThanOrEqual(b.maxLat);
  expect(WARSAW.lon).toBeGreaterThanOrEqual(b.minLon);
  expect(WARSAW.lon).toBeLessThanOrEqual(b.maxLon);
  expect(encodeCell(cellCenter(encodeCell(WARSAW, 5)), 5)).toBe(
    encodeCell(WARSAW, 5),
  );
});

test("a cell has eight distinct neighbours that touch it", () => {
  const cell = encodeCell(WARSAW, 5);
  const around = neighborCells(cell);
  expect(new Set(around).size).toBe(8);
  for (const other of around)
    expect(bandBetween(cell, other)).toBe(BAND.neighbor);
  expect(bandBetween(cell, cell)).toBe(BAND.sameCell);
});

test("distances and covering cells agree with each other", () => {
  // Warsaw to Kraków is about 252 km in a straight line.
  expect(distanceKm(WARSAW, { lat: 50.0647, lon: 19.945 })).toBeCloseTo(
    252,
    -1,
  );
  expect(distanceToCellKm(WARSAW, encodeCell(WARSAW, 5))).toBe(0);
  const cells = cellsWithin(WARSAW, 10, 5);
  expect(cells).toContain(encodeCell(WARSAW, 5));
  for (const cell of cells)
    expect(distanceToCellKm(WARSAW, cell)).toBeLessThanOrEqual(10);
  const farther = encodeCell({ lat: WARSAW.lat + 0.3, lon: WARSAW.lon }, 5);
  expect(cells).not.toContain(farther);
});

test("malformed cells fail loudly", () => {
  expect(() => cellBounds("u4pr!")).toThrow(/not a geohash/);
});
