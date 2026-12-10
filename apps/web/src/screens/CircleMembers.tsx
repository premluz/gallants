import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { Hex } from "@gallants/protocol";
import { circleService } from "../account/service.ts";
import { CIRCLE_COPY } from "../circles/circleCopy.ts";
import {
  actionsFor,
  type MemberAction,
  revocable,
  roleHolders,
} from "../circles/circlePermissions.ts";
import type { CircleView, MemberView } from "../store/circleMessages.ts";

const copy = CIRCLE_COPY.page;
/** Enough of a persona key to tell members apart; profiles are not shared yet. */
const SHOWN_KEY_CHARS = 8;

export function personaLabel(persona: Hex, me: Hex): string {
  const short = `${persona.slice(0, SHOWN_KEY_CHARS)}…`;
  return persona === me ? `${short} (${copy.you})` : short;
}

interface MembersProps {
  view: CircleView;
  me: Hex;
  act: (work: () => Promise<unknown>) => Promise<void>;
}

function memberWork(scope: string, member: Hex, action: MemberAction) {
  const service = circleService();
  if (action === "admit") return () => service.admit(scope, member);
  if (action === "vouch") return () => service.vouch(scope, member);
  const role = action === "accolade" ? "gallant" : "marshal";
  return () => service.grant(scope, member, role);
}

function describe(member: MemberView): string {
  const status = CIRCLE_COPY.status[member.status];
  const visor = CIRCLE_COPY.persona[member.visor];
  return `${status} · ${visor} · ${member.vouchers.length} ${copy.vouchers}`;
}

/** Members with what this member may do for each, and the role holders (REQ-124). */
export function CircleMembers({ view, me, act }: MembersProps) {
  const holders = roleHolders(view);
  const grants = revocable(view, me);
  return (
    <VStack gap={4}>
      <Heading level={3}>{copy.members}</Heading>
      <List hasDividers aria-label={copy.members}>
        {view.members.map((member) => (
          <ListItem
            key={member.persona}
            label={personaLabel(member.persona, me)}
            description={<Text type="supporting">{describe(member)}</Text>}
            endContent={
              <HStack gap={2} wrap="wrap" hAlign="end">
                {actionsFor(view, me, member).map((action) => (
                  <Button
                    key={action}
                    label={copy.actions[action]}
                    size="sm"
                    onClick={() =>
                      void act(memberWork(view.scope, member.persona, action))
                    }
                  />
                ))}
              </HStack>
            }
          />
        ))}
      </List>
      <Heading level={3}>{copy.holders}</Heading>
      {holders.length === 0 ? (
        <Text type="supporting">{copy.noHolders}</Text>
      ) : (
        <List hasDividers aria-label={copy.holders}>
          {holders.map((grant) => (
            <ListItem
              key={grant.id}
              label={CIRCLE_COPY.roles[grant.role]}
              description={
                <Text type="supporting">{personaLabel(grant.grantee, me)}</Text>
              }
              endContent={
                grants.some((g) => g.id === grant.id) && (
                  <Button
                    label={copy.revoke}
                    size="sm"
                    onClick={() =>
                      void act(() =>
                        circleService().revoke(view.scope, grant.id),
                      )
                    }
                  />
                )
              }
            />
          ))}
        </List>
      )}
    </VStack>
  );
}
