// The Keep honors redactions in storage (ADR-009, REQ-024): the payload bytes of an
// event its author redacted in its scope are deleted, and the header and signature stay
// so the log still verifies. The protocol's `mayErase` decides, as reducers do. Either
// may arrive first, so a redaction is noted and a later target is filed erased.
import {
  EVENT,
  erasureOf,
  mayErase,
  parseEvent,
  type SignedEvent,
  withoutPayload,
} from "@gallants/protocol";
import type { KeepStorage } from "./storage/keep-storage.ts";

/**
 * The form to file `event` in: without its payload if a noted redaction covers it. An
 * assist agreement's Chapter is noted first, because an ended agreement must still
 * tell the Keep whose Marshal to serve the end (ADR-023, decision 15), and a Chapter's
 * key is a public Circle id, not personal data.
 */
export async function asFiled(
  storage: KeepStorage,
  event: SignedEvent,
): Promise<SignedEvent> {
  const { author, scope, type } = event.header;
  const chapter = event.payload?.chapter;
  if (type === EVENT.assistAgreed && typeof chapter === "string") {
    await storage.noteAgreement(scope, event.id, chapter);
  }
  const erasures = await storage.erasuresOf(event.id);
  const isErased = erasures.some((e) => mayErase({ author, scope, type }, e));
  return isErased ? withoutPayload(event) : event;
}

/** After a redaction is filed: notes it, and erases its target if held. */
export async function honorErasure(
  storage: KeepStorage,
  event: SignedEvent,
): Promise<void> {
  const erasure = erasureOf(event);
  if (erasure === null) return;
  await storage.noteErasure(erasure);
  const target = await storage.stored(erasure.target);
  if (target === null || !mayErase(target, erasure)) return;
  const body: unknown = JSON.parse(target.body);
  const held = parseEvent(body);
  if (held === null) {
    throw new Error(`the Keep holds ${target.id} in a form it cannot read`);
  }
  await storage.rewrite(target.id, JSON.stringify(withoutPayload(held)));
}
