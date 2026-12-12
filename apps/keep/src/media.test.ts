// ADR-025, decision 9 on the Keep: an image is filed by its SHA-256 before the post
// that cites it, served only to a reader of an unredacted citing event, and dropped
// when its author's redaction leaves nothing citing it. The bytes are invented.
import { createHash } from "node:crypto";
import {
  EVENT,
  type Hex,
  type KeyPair,
  MAX_IMAGE_BYTES,
  type SignedEvent,
} from "@gallants/protocol";
import {
  ALDA,
  CATO,
  DARA,
  entityId,
  makeEvent,
  ROOT,
  TINY_JPEG,
  tinyJpeg,
} from "@gallants/protocol/testing";
import { openMemoryDriver } from "@gallants/store/wasm";
import { beforeEach, expect, test } from "vitest";
import { HttpError } from "./http-util.ts";
import { Keep } from "./keep.ts";
import { MEDIA_GRACE_MS } from "./media.ts";
import { sqliteStorage } from "./storage/sqlite-storage.ts";
import { found } from "./testing/harness.ts";

const IMAGE = Buffer.from(TINY_JPEG).toString("base64");
const NAME = createHash("sha256")
  .update(Buffer.from(IMAGE, "base64"))
  .digest("hex");
const NOW = 1_000;
let keep: Keep;

beforeEach(async () => {
  keep = await Keep.open(
    sqliteStorage(await openMemoryDriver()),
    ROOT.publicKey,
  );
  await found(keep);
  // Dara is a Squire of the test Circle, allowed to post by its Charter.
  const allowed = makeEvent({
    type: EVENT.charterSet,
    by: ROOT,
    entity: entityId("charter-squires"),
    lamport: 3,
    fields: { fields: { squires_post: "yes" } },
  });
  expect((await keep.push([allowed]))[0]?.status).toBe("accepted");
});

const post = (media: readonly string[], label = "post-with-image") =>
  makeEvent({
    type: EVENT.postPublished,
    by: DARA,
    entity: entityId(label),
    lamport: 4,
    fields: { kind: "member", body: "Invented", media: [...media] },
  });

const redact = (by: KeyPair, target: SignedEvent) =>
  makeEvent({
    type: EVENT.redacted,
    by,
    entity: entityId(`redact-${by.publicKey}`),
    lamport: 5,
    fields: { target: target.id, reason: "" },
  });

async function status(event: SignedEvent): Promise<string> {
  const [decided] = await keep.push([event]);
  if (decided === undefined) throw new Error("no outcome");
  return decided.status === "rejected" ? decided.reason : decided.status;
}

const readAs = (persona: Hex) =>
  keep.media.read(NAME, persona, (...at) => keep.rules.visible(...at));

test("an image is uploaded before the post that cites it", async () => {
  expect(await status(post([NAME]))).toBe("missing_media");
  expect(await keep.media.upload(IMAGE, NOW)).toBe(NAME);
  expect(await status(post([NAME]))).toBe("accepted");
});

test("only a reader of a citing event is served the image", async () => {
  await keep.media.upload(IMAGE, NOW);
  // Not cited yet: no one reads it, its uploader included.
  expect(await readAs(DARA.publicKey)).toBeNull();
  await status(post([NAME]));
  expect(await readAs(DARA.publicKey)).toBe(IMAGE);
  expect(await readAs(CATO.publicKey)).toBeNull();
});

test("the author's redaction drops the image; anyone else's does not", async () => {
  await keep.media.upload(IMAGE, NOW);
  const cited = post([NAME]);
  await status(cited);
  await status(redact(ALDA, cited));
  expect(await readAs(DARA.publicKey)).toBe(IMAGE);
  await status(redact(DARA, cited));
  expect(await readAs(DARA.publicKey)).toBeNull();
  expect(await status(post([NAME], "a-later-post"))).toBe("missing_media");
});

test("an upload nothing cites is dropped after the grace period", async () => {
  await keep.media.upload(IMAGE, NOW);
  const other = Buffer.from(tinyJpeg("Other invented")).toString("base64");
  await keep.media.upload(other, NOW + MEDIA_GRACE_MS + 1);
  expect(await status(post([NAME]))).toBe("missing_media");
});

test("an upload must be base64 within the size limit", async () => {
  const large = Buffer.alloc(MAX_IMAGE_BYTES + 1).toString("base64");
  await expect(keep.media.upload(large, NOW)).rejects.toThrow(HttpError);
  await expect(keep.media.upload("not base64!", NOW)).rejects.toThrow(
    "an image is sent as base64",
  );
});

test("TASK-080: only a JPEG with no metadata is filed", async () => {
  const text = Buffer.from("Invented image bytes").toString("base64");
  await expect(keep.media.upload(text, NOW)).rejects.toThrow("not_jpeg");
  const soi = TINY_JPEG.subarray(0, 2);
  const exif = [0xff, 0xe1, 0x00, 0x06, 0x45, 0x78, 0x69, 0x66];
  const tagged = Buffer.from([...soi, ...exif, ...TINY_JPEG.subarray(2)]);
  await expect(
    keep.media.upload(tagged.toString("base64"), NOW),
  ).rejects.toThrow("image_metadata");
  expect(await status(post([NAME]))).toBe("missing_media");
});
