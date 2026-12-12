// Moderation as the store worker sends it (ADR-028, decisions 1 to 6); its parser is
// moderationParse.ts.
import type { FlagReason, Hex, SanctionKind } from "@gallants/protocol";

/** What this device's persona in a Circle may do in moderation, by the same table. */
export type ModerationRights = {
  scope: string;
  name: string;
  persona: Hex;
  /** `handle_flags`: works the queue and removes. */
  flagsGrant: Hex | null;
  /** What imposes a sanction: `handle_flags` in a Circle, `manage_order` in the Order. */
  sanctionGrant: Hex | null;
  /** `manage_members`: reviews an appeal. */
  reviewGrant: Hex | null;
};

export const TARGET_KINDS = [
  "post",
  "comment",
  "quest",
  "muster",
  "member",
  "unknown",
] as const;
export type TargetKind = (typeof TARGET_KINDS)[number];

/** Pending until the Keep accepts it (REQ-134). */
export type FlagItem = {
  id: string;
  reason: FlagReason;
  note: string | null;
  createdAt: number;
  /** No outcome names it yet. */
  isOpen: boolean;
  pending: boolean;
};

/** The open flags on one target, oldest first (decision 1). */
export type FlagGroup = {
  scope: string;
  target: string;
  kind: TargetKind;
  /** The words or name flagged, as far as this device holds them. */
  label: string | null;
  /** Who a sanction for it would name; null where this device does not hold it. */
  author: Hex | null;
  flags: FlagItem[];
};

export type SanctionItem = {
  id: string;
  scope: string;
  /** Where its appeal and review are written (decision 6). */
  entity: Hex;
  member: Hex;
  memberName: string | null;
  kind: SanctionKind;
  until: number | null;
  reason: string;
  by: Hex;
  createdAt: number;
  pending: boolean;
  appeal: { text: string; createdAt: number; pending: boolean } | null;
  review: { upheld: boolean; reason: string; pending: boolean } | null;
  mayAppeal: boolean;
  mayReview: boolean;
  /** An appeal no other Steward here can review waits (decision 6). */
  awaitsReviewer: boolean;
};

export type RemovalItem = {
  scope: string;
  target: string;
  kind: TargetKind;
  reason: string;
  createdAt: number;
  pending: boolean;
};

export type ModerationView = {
  scopes: ModerationRights[];
  /** Open flags in the Circles where this device's persona holds `handle_flags`. */
  queue: FlagGroup[];
  /** The flags this device's personas raised, open or closed. */
  raised: FlagGroup[];
  sanctions: SanctionItem[];
  removals: RemovalItem[];
};
