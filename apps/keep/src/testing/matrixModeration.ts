// The moderation cells of TEST-020 (ADR-028): who may close a flag, and who may read
// the audit log. A dismissal naming no flags still needs `handle_flags`.
import { type Action, EVENT, FLAG_AUDIENCE } from "@gallants/protocol";
import { entityId, makeEvent } from "@gallants/protocol/testing";
import { type Cell, label } from "./matrix.ts";

const DISMISS_LAMPORT = 14;

export const MODERATION_CELLS: Partial<Record<Action, Cell>> = {
  handle_flags: (h) => [
    makeEvent({
      type: EVENT.flagDismissed,
      by: h.keys,
      entity: entityId(label(h, "dismissal")),
      lamport: DISMISS_LAMPORT,
      auth: h.circleGrant,
      visibility: FLAG_AUDIENCE,
      fields: { flags: [], reason: "Invented" },
    }),
  ],
};

/** Read through `GET /audit`, not a pull, so it has its own test. */
export const AUDITED: Action = "view_audit_log";
