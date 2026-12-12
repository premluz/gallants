// What moderation left on record for this device: items a Warden removed, with the
// reason every member and the author read (ADR-028, decision 3), and the flags this
// device raised, open or handled (decision 2).
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { MODERATION_COPY } from "../moderation/moderationCopy.ts";
import type { ModerationView } from "../store/moderationMessages.ts";
import { FlagLine, TargetHead } from "./FlagGroupCard.tsx";

const copy = MODERATION_COPY;

function Removals({ view }: { view: ModerationView }) {
  if (view.removals.length === 0) return null;
  return (
    <VStack gap={2}>
      <Heading level={3}>{copy.removals.heading}</Heading>
      {view.removals.map((removal) => (
        <HStack key={`${removal.scope}:${removal.target}`} gap={2} wrap="wrap">
          <Text>
            {copy.removals.item(copy.targets[removal.kind], removal.reason)}
          </Text>
          {removal.pending && (
            <Token label={copy.pending} size="sm" color="yellow" />
          )}
        </HStack>
      ))}
    </VStack>
  );
}

function Raised({ view }: { view: ModerationView }) {
  if (view.raised.length === 0) return null;
  return (
    <VStack gap={2}>
      <Heading level={3}>{copy.raised.heading}</Heading>
      {view.raised.map((group) => (
        <Card key={`${group.scope}:${group.target}`}>
          <VStack gap={2}>
            <TargetHead group={group} />
            {group.flags.map((flag) => (
              <HStack key={flag.id} gap={2} wrap="wrap">
                <FlagLine flag={flag} />
                <Token
                  label={flag.isOpen ? copy.raised.open : copy.raised.closed}
                  size="sm"
                  color="gray"
                />
              </HStack>
            ))}
          </VStack>
        </Card>
      ))}
    </VStack>
  );
}

export function ModerationRecords({ view }: { view: ModerationView }) {
  return (
    <VStack gap={4}>
      <Removals view={view} />
      <Raised view={view} />
    </VStack>
  );
}
