// Builds the moderation a device shows from its Circles' reduced state (ADR-028,
// decisions 1 to 6). The queue is the open flags in Circles where the persona holds
// `handle_flags`, grouped by target, oldest first. What this device wrote and the Keep
// has not accepted yet shows as pending (decision 15).
import type {
  FlagState,
  Hex,
  Readers,
  SanctionState,
  ScopeState,
} from "@gallants/protocol";
import { heldGrant, type Joined } from "./chronicleRights.ts";
import { nameIn } from "./chronicleView.ts";
import type { CircleSource } from "./circleView.ts";
import type {
  FlagGroup,
  ModerationRights,
  ModerationView,
  RemovalItem,
  SanctionItem,
} from "./moderationMessages.ts";
import { targetOf } from "./moderationTargets.ts";

export type Pending = (id: string) => boolean;

function rightsOf(source: CircleSource, joined: Joined): ModerationRights {
  const state = source.state(joined.scope);
  const readers = source.readers(joined.scope);
  const grant = (action: Parameters<typeof heldGrant>[3]) =>
    heldGrant(state, readers, joined.persona, action);
  return {
    ...joined,
    name: state.charter.name ?? "",
    flagsGrant: grant("handle_flags"),
    reviewGrant: grant("manage_members"),
  };
}

function groupsOf(
  state: ScopeState,
  scope: string,
  flags: [string, FlagState][],
  pending: Pending,
): FlagGroup[] {
  const groups = new Map<string, FlagGroup>();
  const oldest = [...flags].sort(([, a], [, b]) => a.created_at - b.created_at);
  for (const [id, flag] of oldest) {
    const group = groups.get(flag.target) ?? {
      scope,
      target: flag.target,
      ...targetOf(state, flag.target),
      flags: [],
    };
    const { reason, note, created_at } = flag;
    const isOpen = flag.closedBy === null;
    const item = { id, reason, note, createdAt: created_at, isOpen };
    group.flags.push({ ...item, pending: pending(id) });
    groups.set(flag.target, group);
  }
  return [...groups.values()];
}

/** Another holder of `manage_members` than the imposer, who may review (decision 6). */
function hasReviewer(state: ScopeState, readers: Readers, imposer: Hex) {
  return Object.values(state.grants).some(
    ({ grantee }) =>
      grantee !== null &&
      grantee !== imposer &&
      heldGrant(state, readers, grantee, "manage_members") !== null,
  );
}

function sanctionOf(
  [id, s]: [string, SanctionState],
  rights: ModerationRights,
  state: ScopeState,
  readers: Readers,
  pending: Pending,
): SanctionItem {
  const { appeal, review } = s;
  const waiting = appeal !== null && review === null;
  const isOwn = s.by === rights.persona;
  return {
    id,
    scope: s.scope,
    entity: s.entity,
    member: s.member,
    memberName: nameIn(state, s.member),
    kind: s.kind,
    until: s.until,
    reason: s.reason,
    by: s.by,
    createdAt: s.created_at,
    pending: pending(id),
    appeal: appeal && {
      text: appeal.text,
      createdAt: appeal.created_at,
      pending: pending(appeal.event),
    },
    review: review && {
      upheld: review.upheld,
      reason: review.reason,
      pending: pending(review.event),
    },
    mayAppeal: s.member === rights.persona && appeal === null,
    mayReview: waiting && rights.reviewGrant !== null && !isOwn,
    awaitsReviewer: waiting && !hasReviewer(state, readers, s.by),
  };
}

function removalsOf(state: ScopeState, scope: string, pending: Pending) {
  return Object.entries(state.moderation.removals).map(
    ([target, r]): RemovalItem => ({
      scope,
      target,
      kind: targetOf(state, target).kind,
      reason: r.reason,
      createdAt: r.created_at,
      pending: pending(r.event),
    }),
  );
}

function inScope(
  source: CircleSource,
  rights: ModerationRights,
  mine: ReadonlySet<string>,
  pending: Pending,
) {
  const state = source.state(rights.scope);
  const readers = source.readers(rights.scope);
  const flags = Object.entries(state.moderation.flags);
  const open = flags.filter(([, flag]) => flag.closedBy === null);
  const own = flags.filter(([, flag]) => mine.has(flag.by));
  const sanctions = Object.entries(state.moderation.sanctions).map((entry) =>
    sanctionOf(entry, rights, state, readers, pending),
  );
  return {
    queue:
      rights.flagsGrant === null
        ? []
        : groupsOf(state, rights.scope, open, pending),
    raised: groupsOf(state, rights.scope, own, pending),
    sanctions,
    removals: removalsOf(state, rights.scope, pending),
  };
}

/** `joined` lists each Circle once, with the persona that is a member there. */
export function moderationView(
  source: CircleSource,
  joined: readonly Joined[],
  personas: readonly Hex[],
  pending: Pending,
): ModerationView {
  const scopes = joined.map((circle) => rightsOf(source, circle));
  const mine = new Set<string>(personas);
  const parts = scopes.map((rights) => inScope(source, rights, mine, pending));
  return {
    scopes,
    queue: parts.flatMap((part) => part.queue),
    raised: parts.flatMap((part) => part.raised),
    sanctions: parts.flatMap((part) => part.sanctions),
    removals: parts.flatMap((part) => part.removals),
  };
}
