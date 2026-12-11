// The worker's side of Chronicle images (ADR-025, decision 9). Images made here go to
// the Keep before the push, because the Keep refuses an event citing an image it lacks
// and that refusal is final; a failed upload stops the sync so nothing is refused.
import type { KeyPair } from "@gallants/protocol";
import type { HttpTransport, LocalStore } from "@gallants/store";
import type { ImageCall } from "./imageMessages.ts";

/** Uploads every waiting image, or throws with the one that could not go. */
export async function uploadPending(
  store: LocalStore,
  transport: HttpTransport,
): Promise<void> {
  for (const { name, data } of store.pendingMedia()) {
    const named = await transport.uploadMedia(data);
    if (named !== name) {
      throw new Error(`image ${name}: the Keep named it ${named}`);
    }
    store.mediaSent(name);
  }
}

export async function answerImage(
  store: LocalStore,
  call: ImageCall,
  transportFor: (keep: string, identity: KeyPair) => HttpTransport,
): Promise<string | null> {
  if (call.kind === "keepImage") {
    store.keepMedia(call.name, call.data);
    return null;
  }
  const held = store.media(call.name);
  if (held !== null) return held;
  const fetched = await transportFor(call.keep, call.identity).fetchMedia(
    call.name,
  );
  if (fetched !== null) store.cacheMedia(call.name, fetched);
  return fetched;
}
