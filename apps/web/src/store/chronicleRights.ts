// What a device's persona may do in each Chronicle it reads (ADR-025, decisions 1, 2,
// 5 and 6), from the same table the Keep enforces (REQ-120). The grant that allows an
// action is the one the event then carries, so what is offered is what is signed.
import {
  type Action,
  CHARTER_YES,
  foundingKeyOf,
  type Hex,
  isRole,
  ORDER_SCOPE,
  type Readers,
  ROLES,
  roleAllows,
  type ScopeState,
  SQUIRES_POST,
} from "@gallants/protocol";
import type { ScopeRights } from "./chronicleMessages.ts";
import type { CircleSource } from "./circleView.ts";

/** A Circle one of this device's personas is a member of. */
export type Joined = { scope: string; persona: Hex };

const READS_ORDER = ROLES.filter((role) =>
  roleAllows(role, "read_order_content"),
);

/** A standing grant the persona holds that allows `action`, or null. */
export function heldGrant(
  state: ScopeState,
  readers: Readers,
  persona: Hex,
  action: Action,
): Hex | null {
  for (const [id, grant] of Object.entries(state.grants)) {
    const { grantee, role } = grant;
    if (grantee !== persona || !grant.stands || grant.revoked) continue;
    if (grant.removed || !isRole(role) || !roleAllows(role, action)) continue;
    if (readers.holds(persona, role)) return id;
  }
  return null;
}

export function circleRights(
  source: CircleSource,
  { scope, persona }: Joined,
): ScopeRights {
  const state = source.state(scope);
  const readers = source.readers(scope);
  const isMember = readers.isMember(persona);
  const postGrant = heldGrant(state, readers, persona, "post_in_circle");
  const newsGrant = heldGrant(state, readers, persona, "publish_circle_news");
  const isSquireAllowed =
    isMember && state.charter[SQUIRES_POST] === CHARTER_YES;
  return {
    scope,
    name: state.charter.name ?? "",
    persona,
    mayPost: postGrant !== null || isSquireAllowed,
    mayPublish: newsGrant !== null,
    mayReact: isMember || postGrant !== null,
    postGrant,
    newsGrant,
  };
}

const isRecognized = (source: CircleSource, scope: string) => {
  const key = foundingKeyOf(scope);
  return key !== null && (source.order().circles[key]?.kind ?? null) !== null;
};

/**
 * A member of the Order holds an Order grant of a role that reads it, or is admitted
 * to a recognized Circle; anyone else reads no Order Chronicle (decision 1).
 */
export function orderRights(
  source: CircleSource,
  joined: readonly Joined[],
  personas: readonly Hex[],
): ScopeRights | null {
  const readers = source.readers(ORDER_SCOPE);
  const holder = personas.find((persona) =>
    READS_ORDER.some((role) => readers.holds(persona, role)),
  );
  const admitted = joined.find(({ scope }) => isRecognized(source, scope));
  const persona = holder ?? admitted?.persona;
  if (persona === undefined) return null;
  const state = source.order();
  const newsGrant = heldGrant(state, readers, persona, "publish_circle_news");
  return {
    scope: ORDER_SCOPE,
    name: "",
    persona,
    mayPost: false,
    mayPublish: newsGrant !== null,
    mayReact: true,
    postGrant: null,
    newsGrant,
  };
}
