// What the device offers a member on a Circle's page. It hides what the member's roles
// do not allow (REQ-120); the Keep still decides on sync.
import {
  type Action,
  type Hex,
  type Role,
  roleAllows,
  VOUCHES_FOR_GALLANT,
} from "@gallants/protocol";
import type {
  CircleView,
  GrantView,
  MemberView,
} from "../store/circleMessages.ts";

export type MemberAction = "admit" | "vouch" | "accolade" | "marshal";

/** Roles a Steward may take away from this page; Gallant status stays (REQ-071). */
const REVOCABLE: readonly Role[] = ["marshal", "warden", "herald"];

export function can(view: CircleView, me: Hex, action: Action): boolean {
  return view.grants.some(
    (g) => g.grantee === me && g.isHeld && roleAllows(g.role, action),
  );
}

export function holds(view: CircleView, persona: Hex, role: Role): boolean {
  return view.grants.some(
    (g) => g.grantee === persona && g.role === role && g.isHeld,
  );
}

const isGranted = (view: CircleView, persona: Hex, role: Role) =>
  view.grants.some((g) => g.grantee === persona && g.role === role);

export function actionsFor(
  view: CircleView,
  me: Hex,
  member: MemberView,
): MemberAction[] {
  const steward = can(view, me, "manage_members");
  if (member.status === "requested") return steward ? ["admit"] : [];
  if (member.status !== "member") return [];
  const isGallant = holds(view, member.persona, "gallant");
  const actions: MemberAction[] = [];
  const isOther = member.persona !== me;
  if (isOther && !isGallant && can(view, me, "vouch")) {
    if (!member.vouchers.includes(me)) actions.push("vouch");
  }
  if (!steward) return actions;
  const vouched = member.vouchers.length >= VOUCHES_FOR_GALLANT;
  if (!isGallant && vouched) actions.push("accolade");
  const canLead = member.visor === "named" && isGallant;
  if (canLead && !isGranted(view, member.persona, "marshal")) {
    actions.push("marshal");
  }
  return actions;
}

/** The grants a Steward may revoke here. */
export function revocable(view: CircleView, me: Hex): GrantView[] {
  if (!can(view, me, "manage_members")) return [];
  return view.grants.filter((g) => REVOCABLE.includes(g.role));
}

/** Role holders now, for every member to see (REQ-124). */
export function roleHolders(view: CircleView): GrantView[] {
  return view.grants.filter((g) => g.isHeld);
}
