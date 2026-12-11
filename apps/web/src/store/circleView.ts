// Builds what the page shows of Circles from reduced state. The store worker passes its
// read models; the Node.js tests pass states reduced from their own events.
import {
  foundingKeyOf,
  type Hex,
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
  MemberView,
  ReportView,
  SummonsView,
} from "./circleMessages.ts";

/** The read models a view needs: the Circle's, its readers and the Order's. */
export type CircleSource = {
  state(scope: string): ScopeState;
  readers(scope: string): Readers;
  order(): ScopeState;
};

function foundingKey(scope: string): Hex {
  const key = foundingKeyOf(scope);
  if (key === null) throw new Error(`${scope} is not a Circle's scope`);
  return key;
}

const kindIn = (source: CircleSource, scope: string) =>
  source.order().circles[foundingKey(scope)]?.kind ?? null;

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

function reportsOf(state: ScopeState): ReportView[] {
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

function summonsesOf(state: ScopeState): SummonsView[] {
  return Object.entries(state.summonses).flatMap(([entity, summons]) => {
    const { subject, removed, ...rest } = summons;
    return removed || subject === null ? [] : [{ entity, subject, ...rest }];
  });
}

export function circleView(source: CircleSource, scope: string): CircleView {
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
    reports: reportsOf(state),
    calls: callsOf(state),
    summonses: summonsesOf(state),
    roster: rosterOf(state).map(({ since: _since, ...entry }) => entry),
    confirmations: Object.entries(state.confirmationEvents).map(
      ([id, confirmation]) => ({ id, ...confirmation }),
    ),
  };
}
