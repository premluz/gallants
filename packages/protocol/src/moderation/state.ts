// What moderation reduces to (ADR-028, decisions 1 to 6), as far as the reader holds it.
import type { FlagReason, SanctionKind } from "./forms.ts";

export type FlagState = {
  /** An event id, or a persona key for a flag on a member. */
  target: string;
  reason: FlagReason;
  note: string | null;
  by: string;
  created_at: number;
  /** The outcome that closed the flag; null while it waits in the queue. */
  closedBy: string | null;
};

export type RemovalState = {
  /** The `content.removed` event. */
  event: string;
  by: string;
  reason: string;
  created_at: number;
};

export type AppealState = { event: string; text: string; created_at: number };

export type ReviewState = {
  event: string;
  by: string;
  upheld: boolean;
  reason: string;
  created_at: number;
};

export type SanctionState = {
  scope: string;
  entity: string;
  member: string;
  kind: SanctionKind;
  until: number | null;
  reason: string;
  flags: string[];
  by: string;
  created_at: number;
  appeal: AppealState | null;
  review: ReviewState | null;
};

export type ModerationState = {
  flags: { [flagId: string]: FlagState };
  /** Removed items, by the id of the event a Warden named. */
  removals: { [target: string]: RemovalState };
  sanctions: { [sanctionId: string]: SanctionState };
};

export function emptyModeration(): ModerationState {
  return { flags: {}, removals: {}, sanctions: {} };
}

/** Whether a sanction still holds at `now`: not lifted on appeal, and not run out. */
export function isInForce(sanction: SanctionState, now: number): boolean {
  if (sanction.review?.upheld === false) return false;
  if (sanction.kind === "warning") return false;
  return sanction.until === null || now < sanction.until;
}

/** Members a sanction keeps out of matching at `now` (ADR-023's sanction filter). */
export function sanctionedAt(
  moderation: ModerationState,
  now: number,
): Set<string> {
  return new Set(
    Object.values(moderation.sanctions)
      .filter((sanction) => isInForce(sanction, now))
      .map((sanction) => sanction.member),
  );
}
