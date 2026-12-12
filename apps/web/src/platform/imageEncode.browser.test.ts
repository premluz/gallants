import { jpegRefusal, MAX_IMAGE_BYTES } from "@gallants/protocol";
import { expect, test } from "vitest";
import { MAX_EDGE, reencodeImage } from "./imageEncode.ts";

const SOI = [0xff, 0xd8];
const APP1 = [0xff, 0xe1];
const EXIF_HEADER = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00];
const SMALL_EDGE = 64;
const LARGE_WIDTH = 4000;
const LARGE_HEIGHT = 3000;
const CHANNELS = 4;
const ALPHA_OFFSET = 3;
const OPAQUE = 255;
const RANDOM_CHUNK_BYTES = 65_536;
const LENGTH_FIELD_BYTES = 2;
const ASCII_GPS = "GPS invented-coordinates 00.0000 00.0000";

function ascii(text: string): number[] {
  return Array.from(text, (char) => char.charCodeAt(0));
}

function contains(haystack: Uint8Array, needle: readonly number[]): boolean {
  const last = haystack.length - needle.length;
  for (let start = 0; start <= last; start++) {
    if (needle.every((byte, offset) => haystack[start + offset] === byte)) {
      return true;
    }
  }
  return false;
}

async function smallJpeg(): Promise<Uint8Array> {
  const canvas = new OffscreenCanvas(SMALL_EDGE, SMALL_EDGE);
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("no 2d context");
  context.fillStyle = "#336699";
  context.fillRect(0, 0, SMALL_EDGE, SMALL_EDGE);
  const blob = await canvas.convertToBlob({ type: "image/jpeg" });
  return new Uint8Array(await blob.arrayBuffer());
}

function withExif(jpeg: Uint8Array): Uint8Array<ArrayBuffer> {
  const payload = [...EXIF_HEADER, ...ascii(ASCII_GPS)];
  const length = payload.length + LENGTH_FIELD_BYTES;
  const segment = [...APP1, length >> 8, length & 0xff, ...payload];
  return Uint8Array.from([...SOI, ...segment, ...jpeg.subarray(SOI.length)]);
}

function noise(width: number, height: number): Promise<Blob> {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("no 2d context");
  const pixels = new Uint8ClampedArray(width * height * CHANNELS);
  // getRandomValues refuses more than 64 KiB per call, so fill in chunks.
  for (let at = 0; at < pixels.length; at += RANDOM_CHUNK_BYTES) {
    crypto.getRandomValues(pixels.subarray(at, at + RANDOM_CHUNK_BYTES));
  }
  for (let i = ALPHA_OFFSET; i < pixels.length; i += CHANNELS)
    pixels[i] = OPAQUE;
  context.putImageData(new ImageData(pixels, width, height), 0, 0);
  return canvas.convertToBlob({ type: "image/png" });
}

test("re-encoding drops the EXIF segment and its GPS bytes", async () => {
  const input = withExif(await smallJpeg());
  expect(contains(input, ascii("Exif"))).toBe(true);
  const output = await reencodeImage(new Blob([input], { type: "image/jpeg" }));
  expect([output[0], output[1]]).toEqual(SOI);
  expect(contains(output, ascii("Exif"))).toBe(false);
  expect(contains(output, ascii("GPS"))).toBe(false);
  // The Keep's own check (TASK-080) takes what this engine encodes, and not the input.
  expect(jpegRefusal(output)).toBeNull();
  expect(jpegRefusal(input)).toBe("image_metadata");
  expect(output.length).toBeLessThanOrEqual(MAX_IMAGE_BYTES);
  const bitmap = await createImageBitmap(new Blob([output]));
  expect(bitmap.width).toBe(SMALL_EDGE);
  bitmap.close();
});

test("a large noisy image fits the byte and edge limits", async () => {
  const output = await reencodeImage(await noise(LARGE_WIDTH, LARGE_HEIGHT));
  expect(output.length).toBeLessThanOrEqual(MAX_IMAGE_BYTES);
  expect(jpegRefusal(output)).toBeNull();
  const bitmap = await createImageBitmap(new Blob([output]));
  expect(Math.max(bitmap.width, bitmap.height)).toBeLessThanOrEqual(MAX_EDGE);
  bitmap.close();
});

test("bytes that are not an image are rejected", async () => {
  const junk = new Blob([new Uint8Array(ascii("not an image at all"))]);
  await expect(reencodeImage(junk)).rejects.toThrow(/could not be decoded/);
});
