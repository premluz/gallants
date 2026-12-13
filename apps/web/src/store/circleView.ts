// Builds what the page shows of Circles from reduced state. The store worker passes its
// read models; the Node.js tests pass states reduced from their own events.
import {
  EVENT,
  foundingKeyOf,
  type Hex,
  isAssisting,
  isRole,
  type Readers,
  rosterOf,
  type ScopeState,
} from "@gallants/protocol";
import type {
  CallView,
  CircleSummary,
  CircleView,
  GrantView,
  LentRoster,
  MemberView,
  ReportView,
  RosterView,
  SummonsView,
} from "./circleMessages.ts";
import { recordsOf } from "./memberRecords.ts";

/** The read models a view needs: the Circle's, its readers and the Order's. */
export type CircleSource = {
  state(scope: string): ScopeState;
  readers(scope: string): Readers;
  order(): ScopeState;
  /** Scopes this device holds an event of the type in. */
  holding(type: string): string[];
};

/** Entities of the scope with an event this device has not got to the Keep yet. */
export type Awaiting = ReadonlySet<string>;

function foundingKey(scope: string): Hex {
  const key = foundingKeyOf(scope);
  if (key === null) throw new Error(`${scope} is not a Circle's scope`);
  return key;
}

const kindIn = (source: CircleSource, scope: string) =>
  source.order().circles[foundingKey(scope)]?.kind ?? null;

/** The founding keys of the Chapters the Order recognizes, as this device holds them. */
export function recognizedChapters(source: CircleSource): Hex[] {
  return Object.entries(source.order().circles)
    .filter(([, { kind }]) => kind === "chapter")
    .map(([key]) => key)
    .sort();
}

export function circleSummaries(
  source: CircleSource,
  persona: Hex,
  joined: readonly string[],
): CircleSummary[] {
  return joined.map((scope) => {
    const state = source.state(scope);
    return {
      scope,
      kind: kindIn(source, scope),
      name: state.charter.name ?? "",
      status: state.memberships[persona]?.status ?? null,
    };
  });
}

function grantsOf(state: ScopeState, readers: Readers): GrantView[] {
  const grants: GrantView[] = [];
  for (const [id, grant] of Object.entries(state.grants)) {
    const { grantee, role, entity } = grant;
    if (grantee === null || !isRole(role)) continue;
    if (!grant.stands || grant.revoked || grant.removed) continue;
    grants.push({
      id,
      entity,
      grantee,
      role,
      isHeld: readers.holds(grantee, role),
    });
  }
  return grants;
}

export function reportsOf(state: ScopeState): ReportView[] {
  return Object.entries(state.reports).flatMap(([entity, report]) => {
    const record = state.reportRecords[entity];
    if (report.removed || record === undefined) return [];
    const { status, creator } = report;
    return [{ entity, status, creator, ...record }];
  });
}

function callsOf(state: ScopeState): CallView[] {
  return Object.entries(state.calls)
    .filter(([, call]) => !call.removed)
    .map(([entity, call]) => ({
      entity,
      report: call.report,
      creator: call.creator,
      opened: call.opened,
      fields: call.fields,
      isOpen: call.status === "open",
      outcome: call.outcome,
      taken: call.taken,
      helped: call.helped,
    }));
}

function summonsesOf(state: ScopeState, awaiting: Awaiting): SummonsView[] {
  return Object.entries(state.summonses).flatMap(([entity, summons]) => {
    const { subject, removed, ...rest } = summons;
    if (removed || subject === null) return [];
    return [{ entity, subject, ...rest, isWaiting: awaiting.has(entity) }];
  });
}

const rosterIn = (state: ScopeState): RosterView[] =>
  rosterOf(state).map(({ since: _since, ...entry }) => entry);

/** The rosters of the Fellowships whose agreement to assist this Chapter stands. */
function lentTo(source: CircleSource, scope: string): LentRoster[] {
  const chapter = foundingKey(scope);
  return source
    .holding(EVENT.assistAgreed)
    .filter((fellowship) => fellowship !== scope)
    .map((fellowship) => ({ fellowship, state: source.state(fellowship) }))
    .filter(({ state }) => isAssisting(state, chapter))
    .map(({ fellowship, state }) => ({
      scope: fellowship,
      roster: rosterIn(state),
    }));
}

/**
 * Circles the persona never joined where a Summons names them: Chapters their
 * Fellowship assists (ADR-023, decision 15).
 */
export function summonedElsewhere(
  source: CircleSource,
  persona: Hex,
  joined: readonly string[],
): string[] {
  return source
    .holding(EVENT.summonsSent)
    .filter((scope) => !joined.includes(scope))
    .filter((scope) =>
      Object.values(source.state(scope).summonses).some(
        (summons) => summons.subject === persona,
      ),
    );
}

export function circleView(
  source: CircleSource,
  scope: string,
  awaiting: Awaiting,
): CircleView {
  const state = source.state(scope);
  const members: MemberView[] = Object.entries(state.memberships).map(
    ([persona, membership]) => ({
      persona,
      status: membership.status,
      visor: membership.visor,
      vouchers: state.vouches[persona] ?? [],
    }),
  );
  return {
    scope,
    foundingKey: foundingKey(scope),
    kind: kindIn(source, scope),
    charter: { ...state.charter },
    members,
    grants: grantsOf(state, source.readers(scope)),
    records: recordsOf(state),
    reports: reportsOf(state),
    calls: callsOf(state),
    summonses: summonsesOf(state, awaiting),
    roster: rosterIn(state),
    confirmations: Object.entries(state.confirmationEvents).map(
      ([id, confirmation]) => ({ id, ...confirmation }),
    ),
    assists: Object.entries(state.assists).flatMap(([chapter, made]) =>
      made.map((assist) => ({ chapter, ...assist })),
    ),
    lent: lentTo(source, scope),
  };
}
