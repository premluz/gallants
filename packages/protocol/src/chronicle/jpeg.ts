// What a Keep takes as a Chronicle image (ADR-025, decision 9; TASK-080). A device
// re-encodes every image, which drops its metadata; a Keep cannot trust that, so it
// walks the bytes itself: a JPEG from start to end, holding only the segments a
// picture needs. EXIF, XMP, IPTC and comments are refused, and so are bytes after the
// end of the image.

const PREFIX = 0xff;
const SOI = 0xd8;
const EOI = 0xd9;
const SOS = 0xda;
const STUFFED = 0x00;
const RESTART_FIRST = 0xd0;
const RESTART_LAST = 0xd7;
const FRAME_FIRST = 0xc0;
const FRAME_LAST = 0xcf;
/** Reserved for JPEG extensions; no encoder writes it. */
const FRAME_RESERVED = 0xc8;
const MARKER_BYTES = 2;
const LENGTH_BYTES = 2;
const BYTE_BITS = 8;

/** Quantization tables, restart interval, JFIF header, ICC profile, Adobe transform. */
const PICTURE_SEGMENTS: ReadonlySet<number> = new Set([
  0xdb, 0xdd, 0xe0, 0xe2, 0xee,
]);

export type JpegRefusal = "not_jpeg" | "malformed_jpeg" | "image_metadata";

/** Whether a segment with this marker is part of the picture, not a note about it. */
export function isJpegPictureSegment(marker: number): boolean {
  const isFrame =
    marker >= FRAME_FIRST && marker <= FRAME_LAST && marker !== FRAME_RESERVED;
  return isFrame || marker === SOS || PICTURE_SEGMENTS.has(marker);
}

/** Where the segment at `at` ends, or null when its length runs past the bytes. */
function segmentEnd(bytes: Uint8Array, at: number): number | null {
  const high = bytes[at + MARKER_BYTES];
  const low = bytes[at + MARKER_BYTES + 1];
  if (high === undefined || low === undefined) return null;
  const length = (high << BYTE_BITS) + low;
  const end = at + MARKER_BYTES + length;
  return length < LENGTH_BYTES || end > bytes.length ? null : end;
}

/** The first marker after the entropy-coded data that starts at `from`. */
function scanEnd(bytes: Uint8Array, from: number): number {
  let at = from;
  while (at < bytes.length) {
    const next = bytes[at + 1];
    const isMarker =
      bytes[at] === PREFIX &&
      next !== undefined &&
      next !== STUFFED &&
      next !== PREFIX &&
      (next < RESTART_FIRST || next > RESTART_LAST);
    if (isMarker) return at;
    at += 1;
  }
  return at;
}

/** Null for a JPEG that holds a picture and nothing else; otherwise why not. */
export function jpegRefusal(bytes: Uint8Array): JpegRefusal | null {
  if (bytes[0] !== PREFIX || bytes[1] !== SOI) return "not_jpeg";
  let at = MARKER_BYTES;
  let scans = 0;
  for (;;) {
    const marker = bytes[at + 1];
    if (bytes[at] !== PREFIX || marker === undefined) return "malformed_jpeg";
    if (marker === EOI) {
      const isWhole = scans > 0 && at + MARKER_BYTES === bytes.length;
      return isWhole ? null : "malformed_jpeg";
    }
    if (!isJpegPictureSegment(marker)) return "image_metadata";
    const end = segmentEnd(bytes, at);
    if (end === null) return "malformed_jpeg";
    if (marker === SOS) scans += 1;
    at = marker === SOS ? scanEnd(bytes, end) : end;
  }
}
