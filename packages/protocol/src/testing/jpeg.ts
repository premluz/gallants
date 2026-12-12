// A JPEG by structure, for tests of the image store: every segment a baseline file
// needs, in order, around a scan that is not a real picture. What browsers encode is
// checked against the same rule in the web app's browser tests.
const QUANT_VALUES = 64;
const HUFFMAN_LENGTHS = 16;

const SOI = [0xff, 0xd8];
const EOI = [0xff, 0xd9];

function segment(marker: number, payload: readonly number[]): number[] {
  const length = payload.length + 2;
  return [0xff, marker, length >> 8, length & 0xff, ...payload];
}

const JFIF = segment(0xe0, [
  ...new TextEncoder().encode("JFIF"),
  0,
  1,
  1,
  0,
  0,
  1,
  0,
  1,
  0,
  0,
]);
const QUANT = segment(0xdb, [0, ...new Array<number>(QUANT_VALUES).fill(1)]);
/** 8 bits, 1 by 1 pixel, one component. */
const FRAME = segment(0xc0, [8, 0, 1, 0, 1, 1, 1, 0x11, 0]);
const HUFFMAN = segment(0xc4, [
  0,
  1,
  ...new Array<number>(HUFFMAN_LENGTHS - 1).fill(0),
  0,
]);
const SCAN = segment(0xda, [1, 1, 0, 0, 63, 0]);

/** A different file for each label; the label's bytes stand where the scan would. */
export function tinyJpeg(label: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from([
    ...SOI,
    ...JFIF,
    ...QUANT,
    ...FRAME,
    ...HUFFMAN,
    ...SCAN,
    ...new TextEncoder().encode(label),
    ...EOI,
  ]);
}

export const TINY_JPEG = tinyJpeg("Invented image");
