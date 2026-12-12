// The device half of ADR-025 decision 9: every Chronicle image is decoded and drawn onto a
// fresh canvas, then encoded again, so EXIF, GPS and any other metadata of the original
// file never reach the Keep. The result is resized to fit the protocol's size limit.
import { isJpegPictureSegment, MAX_IMAGE_BYTES } from "@gallants/protocol";

export const MAX_EDGE = 1600;
// Below this edge a photo is no longer useful, so the encoder gives up instead.
export const MIN_EDGE = 320;
export const JPEG_QUALITIES: readonly number[] = [0.85, 0.7, 0.55, 0.4];
export const EDGE_SHRINK_FACTOR = 0.75;
const JPEG_TYPE = "image/jpeg";
// JPEG has no alpha: a white ground keeps transparent areas from turning black.
const OPAQUE_GROUND = "white";
const MARKER_PREFIX = 0xff;
const MARKER_SOI_LENGTH = 2;
const MARKER_SOS = 0xda;
const SEGMENT_HEADER_BYTES = 2;

export class ImageEncodeError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "ImageEncodeError";
  }
}

async function decode(input: Blob): Promise<ImageBitmap> {
  try {
    // "from-image" applies the EXIF orientation to the pixels, since the tag is dropped.
    return await createImageBitmap(input, { imageOrientation: "from-image" });
  } catch (cause) {
    throw new ImageEncodeError(
      `Image could not be decoded (${input.size} bytes, type "${input.type}")`,
      { cause },
    );
  }
}

function fitSize(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

async function encodeAt(
  bitmap: ImageBitmap,
  maxEdge: number,
  quality: number,
): Promise<Blob> {
  const { width, height } = fitSize(bitmap.width, bitmap.height, maxEdge);
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (context === null) {
    throw new ImageEncodeError("A 2D canvas context is not available");
  }
  context.fillStyle = OPAQUE_GROUND;
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  return canvas.convertToBlob({ type: JPEG_TYPE, quality });
}

async function encodeWithinLimit(bitmap: ImageBitmap): Promise<Blob> {
  let edge = MAX_EDGE;
  while (edge >= MIN_EDGE) {
    for (const quality of JPEG_QUALITIES) {
      const blob = await encodeAt(bitmap, edge, quality);
      if (blob.size <= MAX_IMAGE_BYTES) return blob;
    }
    edge = Math.floor(edge * EDGE_SHRINK_FACTOR);
  }
  throw new ImageEncodeError(
    `Image does not fit ${MAX_IMAGE_BYTES} bytes at an edge of ${MIN_EDGE} pixels or more`,
  );
}

// Some engines (WebKit) write their own EXIF and Photoshop blocks. They hold nothing of
// the original, but dropping every segment that is not part of the picture keeps the
// guarantee independent of the engine, and is the rule the Keep checks (TASK-080).
// Segments end at the start of scan, where entropy-coded data begins.
export function stripMetadata(jpeg: Uint8Array): Uint8Array<ArrayBuffer> {
  const kept: Uint8Array[] = [jpeg.subarray(0, MARKER_SOI_LENGTH)];
  let at = MARKER_SOI_LENGTH;
  for (;;) {
    const [prefix, marker, high, low] = jpeg.subarray(at, at + 4);
    if (prefix !== MARKER_PREFIX || marker === undefined) {
      throw new ImageEncodeError(`Encoded JPEG has a bad marker at byte ${at}`);
    }
    if (marker === MARKER_SOS) break;
    if (high === undefined || low === undefined) {
      throw new ImageEncodeError(`Encoded JPEG ends inside a segment at ${at}`);
    }
    const size = (high << 8) + low + SEGMENT_HEADER_BYTES;
    if (isJpegPictureSegment(marker)) kept.push(jpeg.subarray(at, at + size));
    at += size;
  }
  kept.push(jpeg.subarray(at));
  const out = new Uint8Array(kept.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of kept) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export async function reencodeImage(
  input: Blob,
): Promise<Uint8Array<ArrayBuffer>> {
  const bitmap = await decode(input);
  try {
    const blob = await encodeWithinLimit(bitmap);
    return stripMetadata(new Uint8Array(await blob.arrayBuffer()));
  } finally {
    bitmap.close();
  }
}
