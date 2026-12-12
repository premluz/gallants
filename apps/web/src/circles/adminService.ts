// A Steward's administration of a Circle beyond admitting and roles (ADR-028,
// decisions 9 and 10): Charter settings, and declining or removing a member, which is
// `membership.removed` either way. Kept on the device first; the Keep decides on sync.
import { EVENT, type Hex, membershipEntity } from "@gallants/protocol";
import { type Settings, settingsPayload } from "./charterSettings.ts";
import { type CircleDeps, createCircleWriter } from "./circleWriter.ts";

export function createAdminService(deps: CircleDeps) {
  const writer = createCircleWriter(deps);
  return {
    /** Signs only the fields `draft` changes from the Charter this device holds. */
    async settings(scope: string, draft: Settings): Promise<void> {
      const { charter } = await (await deps.store()).circle(scope);
      const payload = settingsPayload(charter, draft);
      await writer.act(
        scope,
        "manage_members",
        { type: EVENT.charterSet, auth: null },
        payload,
      );
    },
    /** Declines a request to join, or removes a member. */
    async remove(scope: string, member: Hex): Promise<void> {
      await writer.act(
        scope,
        "manage_members",
        {
          type: EVENT.membershipRemoved,
          auth: null,
          entity: membershipEntity(scope, member),
        },
        { member },
      );
    },
  };
}

export type AdminService = ReturnType<typeof createAdminService>;
