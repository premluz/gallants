// The Chronicle reducer (ADR-025): one pass in protocol order, each event judged by
// the Charter, memberships and grants as they stood at that point.
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import type { Authority } from "../reducers/authority.ts";
import { edit, notice, pin, publish } from "./posts.ts";
import { chronicleStanding, chronicleVisibility } from "./standing.ts";
import { type ChronicleState, emptyChronicle, type Step } from "./state.ts";
import { comment, editComment, react } from "./threads.ts";

type Skip = (event: SignedEvent, reason: string) => void;

const STEPS: Readonly<Record<string, Step>> = {
  [EVENT.postPublished]: publish,
  [EVENT.postEdited]: edit,
  [EVENT.postPinned]: pin,
  [EVENT.commentAdded]: comment,
  [EVENT.commentEdited]: editComment,
  [EVENT.reactionSet]: react,
  [EVENT.noticePosted]: notice,
};

// A Chronicle event read by a wider audience than its scope's would leak (decision 1).
function misplaced(event: SignedEvent): string | null {
  const expected = chronicleVisibility(event.header.scope);
  if (expected === null) return "wrong_scope";
  return event.header.visibility === expected ? null : "wrong_visibility";
}

/** `ordered` is in protocol order with redactions honored. */
export function reduceChronicle(
  ordered: readonly SignedEvent[],
  authority: Authority,
  skip: Skip,
): ChronicleState {
  const standing = chronicleStanding(authority);
  const state = emptyChronicle();
  for (const event of ordered) {
    standing.pass(event);
    const step = STEPS[event.header.type];
    if (step === undefined) continue;
    const reason = misplaced(event) ?? step(event, state, standing);
    if (reason !== null) skip(event, reason);
  }
  return state;
}
