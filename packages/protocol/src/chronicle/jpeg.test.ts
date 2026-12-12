import { expect, test } from "vitest";
import { TINY_JPEG } from "../testing/jpeg.ts";
import { jpegRefusal } from "./jpeg.ts";

const SOI_BYTES = 2;
const EOI_BYTES = 2;
const EXIF = [0xff, 0xe1];
const IPTC = [0xff, 0xed];
const COMMENT = [0xff, 0xfe];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** The fixture with a segment of the given marker placed right after its start. */
function withSegment(marker: number[], text: string): Uint8Array {
  const payload = Array.from(new TextEncoder().encode(text));
  const length = payload.length + 2;
  return Uint8Array.from([
    ...TINY_JPEG.subarray(0, SOI_BYTES),
    ...marker,
    length >> 8,
    length & 0xff,
    ...payload,
    ...TINY_JPEG.subarray(SOI_BYTES),
  ]);
}

test("a JPEG holding only a picture is taken", () => {
  expect(jpegRefusal(TINY_JPEG)).toBeNull();
});

test("bytes that are not a JPEG are refused", () => {
  expect(jpegRefusal(Uint8Array.from(PNG))).toBe("not_jpeg");
  expect(jpegRefusal(new TextEncoder().encode("<script>"))).toBe("not_jpeg");
  expect(jpegRefusal(new Uint8Array())).toBe("not_jpeg");
});

test("EXIF, IPTC and a comment are refused", () => {
  expect(jpegRefusal(withSegment(EXIF, "Exif GPS"))).toBe("image_metadata");
  expect(jpegRefusal(withSegment(IPTC, "Photoshop"))).toBe("image_metadata");
  expect(jpegRefusal(withSegment(COMMENT, "a note"))).toBe("image_metadata");
});

test("bytes after the end, a cut file and a file with no scan are refused", () => {
  const trailing = Uint8Array.from([...TINY_JPEG, 0x50, 0x4b]);
  expect(jpegRefusal(trailing)).toBe("malformed_jpeg");
  const cut = TINY_JPEG.subarray(0, TINY_JPEG.length - EOI_BYTES);
  expect(jpegRefusal(cut)).toBe("malformed_jpeg");
  const headerOnly = Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]);
  expect(jpegRefusal(headerOnly)).toBe("malformed_jpeg");
  const longSegment = Uint8Array.from([0xff, 0xd8, 0xff, 0xdb, 0xff, 0xff]);
  expect(jpegRefusal(longSegment)).toBe("malformed_jpeg");
});

test("stuffed bytes and restart markers inside a scan are part of the picture", () => {
  const body = TINY_JPEG.subarray(0, TINY_JPEG.length - EOI_BYTES);
  const more = Uint8Array.from([
    ...body,
    0xff,
    0x00,
    0xff,
    0xd0,
    0x12,
    0xff,
    0xd9,
  ]);
  expect(jpegRefusal(more)).toBeNull();
});
