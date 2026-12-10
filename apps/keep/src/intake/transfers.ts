// Admission of a Report passed on from another scope of this Keep (ADR-022, decision
// 8). A Keep's gate, not a protocol rule: a copy that fails it pays as any Report does.
import {
  foundingKeyOf,
  type Hex,
  reduceEvents,
  type SignedEvent,
} from "@gallants/protocol";

const ORIGIN_SEPARATOR = "#";

/** The scope and entity a copy says it came from; null when it names none. */
export function originOf(
  copy: SignedEvent,
): { scope: string; entity: string } | null {
  const origin = copy.payload?.origin;
  if (typeof origin !== "string") return null;
  const [scope, entity, ...rest] = origin.split(ORIGIN_SEPARATOR);
  if (scope === undefined || entity === undefined || rest.length > 0) {
    return null;
  }
  return { scope, entity };
}

/**
 * Whether the original stands transferred to the copy's scope under the copy's entity
 * id, by the copy's own author. `log` holds the original's events and its scope's
 * role and membership events.
 */
export function isTransferOf(
  log: readonly SignedEvent[],
  root: Hex,
  original: string,
  copy: SignedEvent,
): boolean {
  const state = reduceEvents(log, root);
  const record = state.reportRecords[original];
  const moved = record?.moved ?? null;
  return (
    state.reports[original]?.status === "transferred" &&
    moved !== null &&
    moved.to === foundingKeyOf(copy.header.scope) &&
    moved.as === copy.header.entity &&
    record?.steps.at(-1)?.author === copy.header.author
  );
}
