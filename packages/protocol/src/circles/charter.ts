// The Charter (ADR-020, decision 4): per-field last write wins among Stewards.
import type { SignedEvent } from "../envelope.ts";
import type { Authority } from "../reducers/authority.ts";
import { GRANTING_ACTION } from "../reducers/authority.ts";
import { textFields } from "../reducers/profile.ts";
import { EVENT } from "../schemas.ts";
import { foundingKeyOf } from "./scope.ts";

export const JOIN_MODES = ["open", "request", "invite"] as const;
export type JoinMode = (typeof JOIN_MODES)[number];
/** Until a Charter says otherwise, a Steward admits each member. */
export const DEFAULT_JOIN_MODE: JoinMode = "request";

export type CharterFields = { [name: string]: string };

export function joinModeOf(charter: CharterFields): JoinMode {
  const mode = charter.join;
  return JOIN_MODES.find((known) => known === mode) ?? DEFAULT_JOIN_MODE;
}

/** Applies one `charter.set` to `charter` when its author may; returns why not. */
export function applyCharter(
  event: SignedEvent,
  authority: Authority,
  charter: CharterFields,
): "not_circle" | "unauthorized" | null {
  if (foundingKeyOf(event.header.scope) === null) return "not_circle";
  if (!authority.allows(event, GRANTING_ACTION)) return "unauthorized";
  for (const [name, value] of textFields(event)) charter[name] = value;
  return null;
}

export const isCharterEvent = (event: SignedEvent) =>
  event.header.type === EVENT.charterSet;
