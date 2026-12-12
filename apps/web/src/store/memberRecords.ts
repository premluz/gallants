// What each member's record on the Circle page shows (ADR-028, decision 9): the roles
// granted them, from grants, and the sanctions imposed on them, as far as this device
// reads them. Revoked roles and lifted sanctions stay, marked as ended.
import {
  type Hex,
  isRole,
  isSanctionKind,
  type Role,
  type SanctionKind,
  type ScopeState,
} from "@gallants/protocol";
import { isRecord } from "./messages.ts";
import { fail, flag, hex } from "./questMessages.ts";

export type MemberRecord = { persona: Hex; ended: boolean } & (
  | { kind: "role"; role: Role }
  | { kind: "sanction"; sanction: SanctionKind }
);

export function recordsOf(state: ScopeState): MemberRecord[] {
  const roles = Object.values(state.grants).flatMap(
    ({ grantee, role, stands, revoked, removed }): MemberRecord[] =>
      grantee === null || !isRole(role) || !stands
        ? []
        : [
            {
              persona: grantee,
              kind: "role",
              role,
              ended: revoked || removed,
            },
          ],
  );
  const sanctions = Object.values(state.moderation.sanctions).map(
    (sanction): MemberRecord => ({
      persona: sanction.member,
      kind: "sanction",
      sanction: sanction.kind,
      ended: sanction.review?.upheld === false,
    }),
  );
  return [...roles, ...sanctions];
}

export function parseRecord(value: unknown): MemberRecord {
  if (!isRecord(value)) fail("member record");
  const persona = hex(value.persona);
  const ended = flag(value.ended, "record ended");
  const { kind, role, sanction } = value;
  if (kind === "role" && isRole(role)) return { persona, ended, kind, role };
  if (kind === "sanction" && isSanctionKind(sanction)) {
    return { persona, ended, kind, sanction };
  }
  return fail("member record kind");
}
