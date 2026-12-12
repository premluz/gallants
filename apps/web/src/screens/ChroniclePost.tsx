// One post in the feed: who wrote it where, its marks, its words and reactions, then
// its comments (ADR-025, decisions 2 to 6).
import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { Timestamp } from "@astryxdesign/core/Timestamp";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { chronicleService } from "../account/service.ts";
import { CHRONICLE_COPY } from "../chronicle/chronicleCopy.ts";
import type { PostView, ScopeRights } from "../store/chronicleMessages.ts";
import { scopeLabel } from "./ChronicleComposer.tsx";
import { PostPhotos } from "./ChronicleImages.tsx";
import { type Act, Reactions, Words } from "./ChronicleParts.tsx";
import { ChronicleThread, isoOf } from "./ChronicleThread.tsx";
import { FlagButton } from "./FlagButton.tsx";

const copy = CHRONICLE_COPY;

interface PostProps {
  post: PostView;
  /** This device's rights where the post is, if it holds a persona there. */
  rights: ScopeRights | undefined;
  /** The Circle's name, or empty for the Order. */
  where: string;
  act: Act;
}

function Marks({ post }: { post: PostView }) {
  return (
    <HStack gap={2}>
      {post.kind === "news" && <Token label={copy.kinds.news} size="sm" />}
      {post.urgent && <Token label={copy.marks.urgent} color="red" size="sm" />}
      {post.pinned && !post.urgent && (
        <Token label={copy.marks.pinned} size="sm" />
      )}
      {post.edited && !post.deleted && (
        <Token label={copy.marks.edited} size="sm" />
      )}
    </HStack>
  );
}

/** Pinning is for those who may publish news where the post is (REQ-096). */
function PinActions({ post, rights, act }: Omit<PostProps, "where">) {
  if (rights === undefined || !rights.mayPublish || post.deleted) return null;
  const pin = (pinned: boolean, urgent: boolean) =>
    void act(() => chronicleService().pin(post, rights, pinned, urgent));
  return (
    <HStack gap={2}>
      {post.pinned ? (
        <Button
          label={copy.unpin}
          size="sm"
          variant="ghost"
          onClick={() => pin(false, false)}
        />
      ) : (
        <>
          <Button
            label={copy.pin}
            size="sm"
            variant="ghost"
            onClick={() => pin(true, false)}
          />
          <Button
            label={copy.urgent}
            size="sm"
            variant="ghost"
            onClick={() => pin(true, true)}
          />
        </>
      )}
    </HStack>
  );
}

export function ChroniclePost({ post, rights, where, act }: PostProps) {
  const service = chronicleService();
  const author = post.name ?? copy.someone;
  return (
    <Card>
      <VStack gap={3}>
        <HStack gap={2} vAlign="center" hAlign="between">
          <HStack gap={2} vAlign="center">
            <Avatar name={author} size="sm" tooltip={false} />
            <VStack gap={0.5}>
              <Text type="label">{author}</Text>
              <Text type="supporting">
                {scopeLabel({ scope: post.scope, name: where })}
              </Text>
            </VStack>
          </HStack>
          <Timestamp value={isoOf(post.createdAt)} format="auto" />
        </HStack>
        <Marks post={post} />
        <Words
          body={post.body}
          isMine={post.isMine}
          act={act}
          onSave={(body) => service.edit(post, body)}
          onRemove={() => service.remove(post)}
        />
        {!post.deleted && rights !== undefined && (
          <PostPhotos media={post.media} persona={rights.persona} />
        )}
        {!post.deleted && (
          <Reactions
            tallies={post.reactions}
            mayReact={rights?.mayReact === true}
            onReact={(reaction) =>
              rights !== undefined &&
              void act(() => service.react(post, rights, reaction))
            }
          />
        )}
        <PinActions post={post} rights={rights} act={act} />
        {rights !== undefined && !post.isMine && !post.deleted && (
          <FlagButton at={rights} target={post.event} act={act} />
        )}
        <ChronicleThread post={post} rights={rights} act={act} />
      </VStack>
    </Card>
  );
}
