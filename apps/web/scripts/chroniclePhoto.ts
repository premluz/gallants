// The photo of the Chronicle evidence run (TEST-017): drawn in the page, given a
// location by script, and read back from the Keep as the Keep serves it.
import type { Hex } from "@gallants/protocol";
import { BRAN } from "@gallants/protocol/testing";
import { HttpTransport } from "@gallants/store";
import type { Page } from "playwright";

/** An image as the Keep serves it to Bran; null where it holds none by that name. */
export async function imageOnKeep(keep: string, name: Hex) {
  const data = await new HttpTransport(keep, BRAN).fetchMedia(name);
  return data === null ? null : Buffer.from(data, "base64");
}

const APP1 = [0xff, 0xe1];
const SOI_BYTES = 2;
const LENGTH_BYTES = 2;
const EXIF_HEADER = "Exif\0\0";
export const GPS_TEXT = "GPS invented-coordinates 00.0000 00.0000";
const PHOTO = { edge: 64, fill: "#336699" } as const;

/** A JPEG drawn in the page, so the browser, not a fixture, made its bytes. */
async function drawnJpeg(page: Page): Promise<number[]> {
  return page.evaluate(async ({ edge, fill }) => {
    const canvas = new OffscreenCanvas(edge, edge);
    const context = canvas.getContext("2d");
    if (context === null) throw new Error("no 2d context");
    context.fillStyle = fill;
    context.fillRect(0, 0, edge, edge);
    const blob = await canvas.convertToBlob({ type: "image/jpeg" });
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  }, PHOTO);
}

/** A photo with a location in its EXIF segment, which the device must remove. */
export async function photoWithLocation(page: Page): Promise<Buffer> {
  const jpeg = Buffer.from(await drawnJpeg(page));
  const payload = Buffer.from(EXIF_HEADER + GPS_TEXT, "latin1");
  const length = Buffer.alloc(LENGTH_BYTES);
  length.writeUInt16BE(payload.length + LENGTH_BYTES);
  return Buffer.concat([
    jpeg.subarray(0, SOI_BYTES),
    Buffer.from(APP1),
    length,
    payload,
    jpeg.subarray(SOI_BYTES),
  ]);
}
