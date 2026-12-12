import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import type { Hex } from "@gallants/protocol";
import { useState } from "react";
import { adminService } from "../account/consoleServices.ts";
import { circleService } from "../account/service.ts";
import { CIRCLE_COPY } from "../circles/circleCopy.ts";
import {
  type AdminAction,
  actionsFor,
  adminActionsFor,
  type MemberAction,
  revocable,
  roleHolders,
} from "../circles/circlePermissions.ts";
import {
  memberName,
  recordsFor,
  searchMembers,
} from "../circles/memberSearch.ts";
import { MODERATION_COPY } from "../moderation/moderationCopy.ts";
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

function adminWork(scope: string, member: Hex, action: AdminAction) {
  if (action === "decline" || action === "remove") {
    return () => adminService().remove(scope, member);
  }
  return () => circleService().grant(scope, member, action);
}

function describe(view: CircleView, member: MemberView): string {
  const status = CIRCLE_COPY.status[member.status];
  const visor = CIRCLE_COPY.persona[member.visor];
  const name = memberName(view, member.persona);
  const facts = `${status} · ${visor} · ${member.vouchers.length} ${copy.vouchers}`;
  const history = recordsFor(view, member.persona).map((record) => {
    const what =
      record.kind === "role"
        ? CIRCLE_COPY.roles[record.role]
        : MODERATION_COPY.kinds[record.sanction];
    return record.ended ? `${what} (${copy.ended})` : what;
  });
  const shown = name === null ? facts : `${name} · ${facts}`;
  return history.length === 0
    ? shown
    : `${shown} · ${copy.history}: ${history.join(", ")}`;
}

/** Members with what this member may do for each, and the role holders (REQ-124). */
export function CircleMembers({ view, me, act }: MembersProps) {
  const holders = roleHolders(view);
  const grants = revocable(view, me);
  const [query, setQuery] = useState("");
  const found = searchMembers(view, query);
  return (
    <VStack gap={4}>
      <Heading level={3}>{copy.members}</Heading>
      <TextInput label={copy.search} value={query} onChange={setQuery} />
      {found.length === 0 && <Text type="supporting">{copy.noMatch}</Text>}
      <List hasDividers aria-label={copy.members}>
        {found.map((member) => (
          <ListItem
            key={member.persona}
            label={personaLabel(member.persona, me)}
            description={
              <Text type="supporting">{describe(view, member)}</Text>
            }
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
                {adminActionsFor(view, me, member).map((action) => (
                  <Button
                    key={action}
                    label={copy.admin[action]}
                    size="sm"
                    variant={action === "remove" ? "destructive" : "secondary"}
                    onClick={() =>
                      void act(adminWork(view.scope, member.persona, action))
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
