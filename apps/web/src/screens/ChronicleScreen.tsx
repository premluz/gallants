import { Avatar } from "@astryxdesign/core/Avatar";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { Timestamp } from "@astryxdesign/core/Timestamp";
import { VStack } from "@astryxdesign/core/VStack";
import { COPY } from "../copy.ts";
import { CHRONICLE, type ChroniclePost } from "../fixtures.ts";

function PostCard({ post }: { post: ChroniclePost }) {
  return (
    <Card>
      <VStack gap={3}>
        <HStack gap={2} vAlign="center" hAlign="between">
          <HStack gap={2} vAlign="center">
            <Avatar name={post.author} size="sm" tooltip={false} />
            <VStack gap={0.5}>
              <Text type="label">{post.author}</Text>
              <Text type="supporting">{post.circle}</Text>
            </VStack>
          </HStack>
          <Timestamp value={post.postedAt} format="auto" />
        </HStack>
        <Heading level={3}>{post.title}</Heading>
        <Text as="p">{post.body}</Text>
      </VStack>
    </Card>
  );
}

export function ChronicleScreen() {
  return (
    <VStack gap={4}>
      <Heading level={2}>{COPY.chronicle.heading}</Heading>
      {CHRONICLE.map((post) => (
        <PostCard key={post.id} post={post} />
      ))}
    </VStack>
  );
}
