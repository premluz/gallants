// The comments under a post, and the form to add one (ADR-025, decision 4).
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Timestamp } from "@astryxdesign/core/Timestamp";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import { chronicleService } from "../account/service.ts";
import { CHRONICLE_COPY } from "../chronicle/chronicleCopy.ts";
import type {
  CommentView,
  PostView,
  ScopeRights,
} from "../store/chronicleMessages.ts";
import { type Act, Reactions, Words } from "./ChronicleParts.tsx";
import { FlagButton } from "./FlagButton.tsx";

const copy = CHRONICLE_COPY;

export const isoOf = (millis: number) => new Date(millis).toISOString();

/** A Squire comments in a Circle only by its Charter; in the Order any member may. */
export const mayComment = (rights: ScopeRights | undefined) =>
  rights !== undefined &&
  (rights.name === "" ? rights.mayReact : rights.mayPost);

interface CommentProps {
  post: PostView;
  comment: CommentView;
  rights: ScopeRights | undefined;
  act: Act;
}

function Comment({ post, comment, rights, act }: CommentProps) {
  const service = chronicleService();
  return (
    <VStack gap={1}>
      <HStack gap={2} vAlign="center">
        <Text type="label">{comment.name ?? copy.someone}</Text>
        <Timestamp value={isoOf(comment.createdAt)} format="auto" />
        {comment.edited && !comment.deleted && (
          <Text type="supporting">{copy.marks.edited}</Text>
        )}
      </HStack>
      <Words
        body={comment.body}
        isMine={comment.isMine}
        act={act}
        onSave={(body) => service.editComment(post, comment, body)}
        onRemove={() => service.removeComment(post, comment)}
      />
      {!comment.deleted && (
        <Reactions
          tallies={comment.reactions}
          mayReact={rights?.mayReact === true}
          onReact={(reaction) =>
            rights !== undefined &&
            void act(() => service.react(post, rights, reaction, comment))
          }
        />
      )}
      {rights !== undefined && !comment.isMine && !comment.deleted && (
        <FlagButton at={rights} target={comment.id} act={act} />
      )}
    </VStack>
  );
}

interface ThreadProps {
  post: PostView;
  rights: ScopeRights | undefined;
  act: Act;
}

export function ChronicleThread({ post, rights, act }: ThreadProps) {
  const [body, setBody] = useState("");
  const send = (held: ScopeRights) =>
    act(async () => {
      await chronicleService().comment(post, held, body);
      setBody("");
    });
  return (
    <VStack gap={3}>
      {post.comments.length > 0 && <Text type="label">{copy.comments}</Text>}
      {post.comments.map((comment) => (
        <Comment
          key={comment.id}
          post={post}
          comment={comment}
          rights={rights}
          act={act}
        />
      ))}
      {rights !== undefined && mayComment(rights) && !post.deleted && (
        <VStack gap={2}>
          <TextArea label={copy.commentBody} value={body} onChange={setBody} />
          <HStack gap={2}>
            <Button
              label={copy.comment}
              size="sm"
              variant="secondary"
              onClick={() => void send(rights)}
            />
          </HStack>
        </VStack>
      )}
    </VStack>
  );
}
