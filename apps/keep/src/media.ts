// Images for the Chronicle (ADR-025, decision 9; REQ-027): filed by their SHA-256
// before the event that cites them, served to whoever may read an unredacted event
// citing them, dropped when nothing cites them any more.
import { createHash } from "node:crypto";
import {
  EVENT,
  type Hex,
  isHex256,
  jpegRefusal,
  MAX_IMAGE_BYTES,
  type SignedEvent,
} from "@gallants/protocol";
import { HttpError, STATUS } from "./http-util.ts";
import type { KeepStorage } from "./storage/keep-storage.ts";

/** How long an upload waits for the event that will cite it, as a device may be slow. */
export const MEDIA_GRACE_MS = 24 * 60 * 60 * 1000;

const CITING_TYPES: ReadonlySet<string> = new Set([
  EVENT.postPublished,
  EVENT.postEdited,
]);

/** The images an event cites; none for a redacted one, whose payload is gone. */
export function citedBy(event: SignedEvent): string[] {
  const media = event.payload?.media;
  if (!CITING_TYPES.has(event.header.type) || !Array.isArray(media)) return [];
  return media.filter((name): name is string => typeof name === "string");
}

/** Which events a persona may read, as the Keep serves them in a pull. */
export type Visible = (
  scope: string,
  persona: Hex,
  bodies: readonly string[],
) => Promise<unknown[]>;

export class MediaShelf {
  private readonly storage: KeepStorage;

  constructor(storage: KeepStorage) {
    this.storage = storage;
  }

  /** Files base64 `data` and returns its name; stale uploads nothing cites go. */
  async upload(data: string, now: number): Promise<Hex> {
    const bytes = Buffer.from(data, "base64");
    if (bytes.length === 0 || bytes.toString("base64") !== data) {
      throw new HttpError(STATUS.badRequest, "an image is sent as base64");
    }
    if (bytes.length > MAX_IMAGE_BYTES) {
      throw new HttpError(STATUS.tooLarge, "the image is larger than allowed");
    }
    // An honest device sends a re-encoded JPEG; the Keep checks it (TASK-080).
    const refusal = jpegRefusal(bytes);
    if (refusal !== null) {
      throw new HttpError(
        STATUS.badRequest,
        `not an image we take: ${refusal}`,
      );
    }
    const name = createHash("sha256").update(bytes).digest("hex");
    await this.storage.putMedia(name, data, now);
    await this.storage.dropUncited(null, now - MEDIA_GRACE_MS);
    return name;
  }

  /** An event citing an image this Keep does not hold is refused. */
  async refusal(event: SignedEvent): Promise<string | null> {
    for (const name of citedBy(event)) {
      if ((await this.storage.media(name)) === null) return "missing_media";
    }
    return null;
  }

  /** Called once the event is stored: records its citations or a redaction's loss. */
  async filed(event: SignedEvent): Promise<void> {
    const cited = citedBy(event);
    const { author, scope, type } = event.header;
    const signer = { id: event.id, author, scope };
    if (cited.length > 0) await this.storage.cite(signer, cited);
    const target = event.payload?.target;
    if (type === EVENT.redacted && typeof target === "string") {
      const names = await this.storage.uncite(target, signer);
      await this.storage.dropUncited(names, Number.POSITIVE_INFINITY);
    }
  }

  /** The image as base64, or null when it is unknown or the persona may not see it. */
  async read(
    name: string,
    persona: Hex,
    visible: Visible,
  ): Promise<string | null> {
    if (!isHex256(name)) return null;
    for (const { scope, body } of await this.storage.citing(name)) {
      if ((await visible(scope, persona, [body])).length > 0) {
        return this.storage.media(name);
      }
    }
    return null;
  }
}
