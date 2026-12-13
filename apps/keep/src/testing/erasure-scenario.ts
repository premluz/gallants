// Redaction in the Keep's storage (ADR-009, REQ-024; part of TEST-002), as a plain
// function so test:postgres runs the checks erasure.test.ts runs on SQLite: the
// author's redaction deletes the payload and the tombstone verifies, whichever of the
// two arrives first; anyone else's redaction, or one of a redaction, erases nothing.
import {
  EVENT,
  type KeyPair,
  type SignedEvent,
  verifyEvent,
} from "@gallants/protocol";
import {
  CATO,
  DARA,
  entityId,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import type { Keep } from "../keep.ts";
import type { KeepStorage } from "../storage/keep-storage.ts";
import { found } from "./harness.ts";

const WORDS = "Invented words to be erased";

function ensure(condition: boolean, message: string): void {
  if (!condition) throw new Error(`erasure scenario: ${message}`);
}

const post = (label: string) =>
  makeEvent({
    type: EVENT.postPublished,
    by: DARA,
    entity: entityId(label),
    lamport: 4,
    fields: { kind: "member", body: WORDS, media: [] },
  });

export const redaction = (by: KeyPair, target: SignedEvent, label: string) =>
  makeEvent({
    type: EVENT.redacted,
    by,
    entity: entityId(label),
    lamport: 5,
    fields: { target: target.id, reason: "deleted" },
  });

async function bodyOf(storage: KeepStorage, id: string): Promise<string> {
  const stored = await storage.stored(id);
  if (stored === null) throw new Error(`erasure scenario: no event ${id}`);
  return stored.body;
}

async function erasedEitherWay(keep: Keep, storage: KeepStorage) {
  const first = post("erasure-post-first");
  await keep.push([first]);
  ensure(
    (await bodyOf(storage, first.id)).includes(WORDS),
    "the post was not filed whole",
  );
  await keep.push([redaction(DARA, first, "erasure-own")]);
  const tombstone = await bodyOf(storage, first.id);
  ensure(!tombstone.includes(WORDS), "the redacted words are still stored");
  const parsed: unknown = JSON.parse(tombstone);
  ensure(
    verifyEvent(parsed).status === "valid",
    "the tombstone does not verify",
  );
  const late = post("erasure-post-late");
  await keep.push([redaction(DARA, late, "erasure-first"), late]);
  ensure(
    !(await bodyOf(storage, late.id)).includes(WORDS),
    "a late target was filed whole",
  );
}

async function othersEraseNothing(keep: Keep, storage: KeepStorage) {
  const target = post("erasure-post-kept");
  const own = redaction(DARA, target, "erasure-kept");
  await keep.push([target, redaction(CATO, target, "erasure-other")]);
  ensure(
    (await bodyOf(storage, target.id)).includes(WORDS),
    "another's redaction erased",
  );
  await keep.push([own, redaction(DARA, own, "erasure-of-redaction")]);
  ensure(
    (await bodyOf(storage, own.id)).includes(target.id),
    "a redaction was erased",
  );
}

export async function erasureScenario(
  keep: Keep,
  storage: KeepStorage,
): Promise<string> {
  await found(keep);
  const allowed = makeEvent({
    type: EVENT.charterSet,
    by: ROOT,
    entity: entityId("erasure-charter"),
    lamport: 3,
    fields: { fields: { squires_post: "yes" } },
  });
  await keep.push([allowed]);
  await erasedEitherWay(keep, storage);
  await othersEraseNothing(keep, storage);
  return "erased either way; others erase nothing";
}
