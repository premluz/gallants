// The moderation reducer (ADR-028, decisions 1 to 6): flags and their outcomes,
// removals, sanctions, one appeal and its review. Whether a sanction stands and which
// appeal and review count is the authority's index, so the reducer and the checks that
// stop a sanctioned member's grants never disagree.
import type { SignedEvent } from "../envelope.ts";
import { EVENT } from "../events.ts";
import type { Authority } from "../reducers/authority.ts";
import { readText } from "../schemas.ts";
import {
  FLAG_AUDIENCE,
  isFlagReason,
  isSanctionKind,
  SANCTION_AUDIENCE,
} from "./forms.ts";
import { removalCheck } from "./removal.ts";
import { sanctionRules } from "./rules.ts";
import { emptyModeration, type ModerationState } from "./state.ts";

type Skip = (event: SignedEvent, reason: string) => void;
type Context = {
  authority: Authority;
  byId: ReadonlyMap<string, SignedEvent>;
  state: ModerationState;
};
type Step = (event: SignedEvent, context: Context) => string | null;

const idsIn = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((id): id is string => typeof id === "string")
    : [];

/** An outcome closes the open flags it names (decision 2). */
function close(event: SignedEvent, { state }: Context): null {
  for (const id of idsIn(event.payload?.flags)) {
    const flag = state.flags[id];
    if (flag !== undefined && flag.closedBy === null) flag.closedBy = event.id;
  }
  return null;
}

const raise: Step = (event, { state }) => {
  const { payload, header } = event;
  if (header.visibility !== FLAG_AUDIENCE) return "wrong_visibility";
  if (payload === null || !isFlagReason(payload.reason)) return null;
  state.flags[event.id] = {
    target: readText(payload, "target"),
    reason: payload.reason,
    note: typeof payload.note === "string" ? payload.note : null,
    by: header.author,
    created_at: header.created_at,
    closedBy: null,
  };
  return null;
};

const dismiss: Step = (event, context) => {
  if (!context.authority.allows(event, "handle_flags")) return "unauthorized";
  if (event.header.visibility !== FLAG_AUDIENCE) return "wrong_visibility";
  return close(event, context);
};

const remove: Step = (event, context) => {
  const { payload, header } = event;
  if (!context.authority.allows(event, "handle_flags")) return "unauthorized";
  if (payload === null) return null;
  const target = readText(payload, "target");
  const known = context.byId.get(target);
  const check = known === undefined ? null : removalCheck(event, known);
  if (check !== null) return check;
  if (Object.hasOwn(context.state.removals, target)) return "superseded";
  context.state.removals[target] = {
    event: event.id,
    by: header.author,
    reason: readText(payload, "reason"),
    created_at: header.created_at,
  };
  return close(event, context);
};

function whyNotImposed(event: SignedEvent): string {
  const { payload, header } = event;
  if (header.visibility !== SANCTION_AUDIENCE) return "wrong_visibility";
  if (payload?.member === header.author) return "self_sanction";
  if (payload?.kind === "suspension" && payload.until === undefined) {
    return "missing_until";
  }
  return "unauthorized";
}

const impose: Step = (event, context) => {
  const { payload, header } = event;
  if (payload === null || !isSanctionKind(payload.kind)) return null;
  if (!context.authority.sanctions.stands(event)) return whyNotImposed(event);
  context.state.sanctions[event.id] = {
    scope: header.scope,
    entity: header.entity,
    member: readText(payload, "member"),
    kind: payload.kind,
    until: typeof payload.until === "number" ? payload.until : null,
    reason: readText(payload, "reason"),
    flags: idsIn(payload.flags),
    by: header.author,
    created_at: header.created_at,
    appeal: null,
    review: null,
  };
  return close(event, context);
};

const sanctionOf = (event: SignedEvent, { state }: Context) =>
  event.payload === null
    ? undefined
    : state.sanctions[readText(event.payload, "sanction")];

const appeal: Step = (event, context) => {
  const sanction = sanctionOf(event, context);
  if (sanction === undefined || event.payload === null) {
    return "unknown_sanction";
  }
  const counted = context.authority.sanctions.appealOf(
    readText(event.payload, "sanction"),
  );
  if (counted?.id === event.id) {
    const { created_at } = event.header;
    const text = readText(event.payload, "text");
    sanction.appeal = { event: event.id, text, created_at };
    return null;
  }
  if (event.header.author !== sanction.member) return "unauthorized";
  return event.header.entity === sanction.entity
    ? "superseded"
    : "wrong_entity";
};

function whyNotReviewed(event: SignedEvent, context: Context): string {
  const sanction = sanctionOf(event, context);
  if (sanction === undefined) return "unknown_sanction";
  if (event.header.author === sanction.by) return "own_sanction";
  if (sanction.appeal === null) return "no_appeal";
  if (!sanctionRules(context.authority.allows).reviews(event)) {
    return "unauthorized";
  }
  if (event.header.entity !== sanction.entity) return "wrong_entity";
  if (event.header.visibility !== SANCTION_AUDIENCE) return "wrong_visibility";
  return "superseded";
}

const review: Step = (event, context) => {
  const sanction = sanctionOf(event, context);
  const { payload, header } = event;
  if (sanction === undefined || payload === null) {
    return whyNotReviewed(event, context);
  }
  const counted = context.authority.sanctions.reviewOf(
    readText(payload, "sanction"),
  );
  if (counted?.id !== event.id) return whyNotReviewed(event, context);
  sanction.review = {
    event: event.id,
    by: header.author,
    upheld: payload.upheld === true,
    reason: readText(payload, "reason"),
    created_at: header.created_at,
  };
  return null;
};

const STEPS: Readonly<Record<string, Step>> = {
  [EVENT.flagRaised]: raise,
  [EVENT.flagDismissed]: dismiss,
  [EVENT.contentRemoved]: remove,
  [EVENT.sanctionImposed]: impose,
  [EVENT.sanctionAppealed]: appeal,
  [EVENT.sanctionReviewed]: review,
};

/** `ordered` is in protocol order, before removals strip what they name. */
export function reduceModeration(
  ordered: readonly SignedEvent[],
  authority: Authority,
  skip: Skip,
): ModerationState {
  const state = emptyModeration();
  const byId = new Map(ordered.map((event) => [event.id, event]));
  const context = { authority, byId, state };
  for (const event of ordered) {
    const step = STEPS[event.header.type];
    if (step === undefined) continue;
    const reason = step(event, context);
    if (reason !== null) skip(event, reason);
  }
  return state;
}
