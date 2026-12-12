// One target in the queue with its open flags, oldest first (ADR-028, decisions 1 to 4):
// a holder of `handle_flags` dismisses them, removes the item, or sanctions its author.
// Each outcome names the flags it closes and is sent with the next sync.
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import { moderationService } from "../account/consoleServices.ts";
import { MODERATION_COPY } from "../moderation/moderationCopy.ts";
import { REMOVABLE } from "../moderation/moderationService.ts";
import type {
  FlagGroup,
  FlagItem,
  ModerationRights,
} from "../store/moderationMessages.ts";
import type { Act } from "./ChronicleParts.tsx";
import { SanctionForm } from "./SanctionForm.tsx";

const copy = MODERATION_COPY;

export function FlagLine({ flag }: { flag: FlagItem }) {
  const reason = copy.reasons[flag.reason];
  return (
    <HStack gap={2} wrap="wrap">
      <Text>{flag.note === null ? reason : `${reason}: ${flag.note}`}</Text>
      {flag.pending && <Token label={copy.pending} size="sm" color="yellow" />}
    </HStack>
  );
}

export function TargetHead({ group }: { group: FlagGroup }) {
  return (
    <VStack gap={1}>
      <HStack gap={2} wrap="wrap">
        <Token label={copy.targets[group.kind]} size="sm" />
        <Token label={copy.queue.flags(group.flags.length)} size="sm" />
      </HStack>
      <Text as="p">{group.label ?? copy.removedText}</Text>
    </VStack>
  );
}

interface FlagGroupCardProps {
  group: FlagGroup;
  rights: ModerationRights;
  act: Act;
}

export function FlagGroupCard({ group, rights, act }: FlagGroupCardProps) {
  const [reason, setReason] = useState("");
  const [isSanctioning, setSanctioning] = useState(false);
  const service = moderationService();
  const isRemovable = REMOVABLE.includes(group.kind);
  return (
    <Card>
      <VStack gap={3}>
        <TargetHead group={group} />
        {group.flags.map((flag) => (
          <FlagLine key={flag.id} flag={flag} />
        ))}
        <TextArea
          label={copy.queue.reason}
          value={reason}
          onChange={setReason}
        />
        {isRemovable && <Text type="supporting">{copy.queue.removeHint}</Text>}
        <HStack gap={2} wrap="wrap">
          <Button
            label={copy.queue.dismiss}
            onClick={() =>
              void act(() => service.dismiss(group, rights, reason))
            }
          />
          {isRemovable && (
            <Button
              variant="destructive"
              label={copy.queue.remove}
              onClick={() =>
                void act(() => service.remove(group, rights, reason))
              }
            />
          )}
          {group.author !== null &&
            group.author !== rights.persona &&
            rights.sanctionGrant !== null && (
              <Button
                variant="secondary"
                label={copy.queue.sanction}
                onClick={() => setSanctioning(!isSanctioning)}
              />
            )}
        </HStack>
        {isSanctioning && group.author !== null && (
          <SanctionForm
            group={group}
            member={group.author}
            rights={rights}
            act={act}
          />
        )}
      </VStack>
    </Card>
  );
}
