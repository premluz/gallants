// Payload generators for Chronicle events (ADR-025), merged into the TEST-003 sets.
import fc from "fast-check";
import type { JsonObject } from "../canonical.ts";
import {
  NO_REACTION,
  NOTICE_ABOUT,
  POST_KINDS,
  REACTIONS,
} from "../chronicle/forms.ts";
import { sha256Hex } from "../crypto.ts";
import { EVENT } from "../events.ts";

const text = fc.string({ maxLength: 12 });
const IMAGES = ["one", "two"].map(sha256Hex);

export function chroniclePayloads(): Readonly<
  Record<string, fc.Arbitrary<JsonObject>>
> {
  const body = { body: text, media: fc.subarray(IMAGES) };
  return {
    [EVENT.postPublished]: fc.record({
      kind: fc.constantFrom(...POST_KINDS),
      ...body,
    }),
    [EVENT.postEdited]: fc.record(body),
    [EVENT.postPinned]: fc.record({
      pinned: fc.boolean(),
      urgent: fc.boolean(),
    }),
    [EVENT.commentAdded]: fc.record({ body: text }),
    [EVENT.reactionSet]: fc.record({
      reaction: fc.constantFrom(...REACTIONS, NO_REACTION),
    }),
    [EVENT.noticePosted]: fc.record({
      about: fc.constantFrom(...NOTICE_ABOUT),
      craft: fc.constantFrom("carpentry", "nursing"),
      cell: fc.constantFrom("u3", "u33dc"),
      count: fc.integer({ min: 1, max: 9 }),
    }),
  };
}
