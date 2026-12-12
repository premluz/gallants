// The Keep honors redactions in storage (ADR-009, REQ-024): the payload bytes of an
// event its author redacted in its scope are deleted, and the header and signature stay
// so the log still verifies. The protocol's `mayErase` decides, as reducers do. Either
// may arrive first, so a redaction is noted and a later target is filed erased.
import {
  EVENT,
  erasedByRemoval,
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

function readHeld(id: string, body: string): SignedEvent {
  const held = parseEvent(JSON.parse(body));
  if (held === null) {
    throw new Error(`the Keep holds ${id} in a form it cannot read`);
  }
  return held;
}

/** After a redaction is filed: notes it, and erases its target if held. */
export async function honorErasure(
  storage: KeepStorage,
  event: SignedEvent,
): Promise<void> {
  if (event.header.type === EVENT.contentRemoved) {
    await honorRemoval(storage, event);
    return;
  }
  const erasure = erasureOf(event);
  if (erasure === null) return;
  await storage.noteErasure(erasure);
  const target = await storage.stored(erasure.target);
  if (target === null || !mayErase(target, erasure)) return;
  const held = readHeld(target.id, target.body);
  await storage.rewrite(target.id, JSON.stringify(withoutPayload(held)));
}

/**
 * After a Warden's removal is accepted (ADR-028, decision 3): erases its target and the
 * events on the target's entity that repeat its words. The Keep refused the removal if
 * the target was not held, and refuses later edits of a removed item, so nothing
 * arrives afterwards that it should have erased.
 */
async function honorRemoval(
  storage: KeepStorage,
  removal: SignedEvent,
): Promise<void> {
  const target = removal.payload?.target;
  if (typeof target !== "string") return;
  const stored = await storage.stored(target);
  if (stored === null) return;
  const bodies = await storage.relevant(stored.scope, stored.entity, []);
  const candidates = bodies.map((body) => readHeld(target, body));
  for (const id of erasedByRemoval(removal, candidates)) {
    const held = candidates.find((candidate) => candidate.id === id);
    if (held === undefined) continue;
    await storage.rewrite(id, JSON.stringify(withoutPayload(held)));
  }
}
