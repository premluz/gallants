import { Avatar } from "@astryxdesign/core/Avatar";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import {
  MetadataList,
  MetadataListItem,
} from "@astryxdesign/core/MetadataList";
import { Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { COPY } from "../copy.ts";
import { PROFILE } from "../fixtures.ts";

const AVATAR_SIZE = "xl";

export function ProfileScreen() {
  const copy = COPY.profile;
  return (
    <VStack gap={4}>
      <HStack gap={4} vAlign="center">
        <Avatar name={PROFILE.alias} size={AVATAR_SIZE} tooltip={false} />
        <VStack gap={1}>
          <Heading level={2}>{PROFILE.alias}</Heading>
          <Text type="supporting">{PROFILE.chapter}</Text>
        </VStack>
      </HStack>
      <Card>
        <MetadataList>
          <MetadataListItem label={copy.crafts}>
            <HStack gap={1} wrap="wrap">
              {PROFILE.crafts.map((craft) => (
                <Token key={craft} label={craft} size="sm" />
              ))}
            </HStack>
          </MetadataListItem>
          <MetadataListItem label={copy.chapter}>
            {PROFILE.chapter}
          </MetadataListItem>
          <MetadataListItem label={copy.fellowships}>
            {PROFILE.fellowships.join(", ")}
          </MetadataListItem>
          <MetadataListItem label={copy.availability}>
            {PROFILE.availability}
          </MetadataListItem>
          <MetadataListItem label={copy.visor}>
            {PROFILE.isVisorDown ? copy.visorDown : copy.visorUp}
          </MetadataListItem>
          <MetadataListItem label={copy.deeds}>
            {String(PROFILE.deedCount)}
          </MetadataListItem>
        </MetadataList>
      </Card>
    </VStack>
  );
}
