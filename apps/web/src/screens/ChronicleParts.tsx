// Parts a post and a comment share: their words with editing, deleting with a
// confirmation, and the reactions (ADR-025, decisions 3, 4 and 6).
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { NO_REACTION, REACTIONS, type Reaction } from "@gallants/protocol";
import { useState } from "react";
import { CHRONICLE_COPY } from "../chronicle/chronicleCopy.ts";
import type { ReactionTally } from "../store/chronicleMessages.ts";

const copy = CHRONICLE_COPY;

export type Act = (work: () => Promise<unknown>) => Promise<void>;

interface WordsProps {
  body: string | null;
  isMine: boolean;
  act: Act;
  onSave: (body: string) => Promise<void>;
  onRemove: () => Promise<void>;
}

/** The words, or the marker a deletion leaves; their author may edit or delete them. */
export function Words({ body, isMine, act, onSave, onRemove }: WordsProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  if (body === null) return <Text type="supporting">{copy.deleted}</Text>;
  if (draft !== null) {
    const save = () =>
      act(async () => onSave(draft).then(() => setDraft(null)));
    return (
      <VStack gap={2}>
        <TextArea label={copy.edit} value={draft} onChange={setDraft} />
        <HStack gap={2}>
          <Button label={copy.save} size="sm" onClick={() => void save()} />
          <Button
            label={copy.cancel}
            size="sm"
            variant="ghost"
            onClick={() => setDraft(null)}
          />
        </HStack>
      </VStack>
    );
  }
  return (
    <VStack gap={2}>
      <Text as="p">{body}</Text>
      {isMine && (
        <HStack gap={2}>
          <Button
            label={copy.edit}
            size="sm"
            variant="ghost"
            onClick={() => setDraft(body)}
          />
          <Button
            label={copy.remove}
            size="sm"
            variant="ghost"
            onClick={() => setIsAsking(true)}
          />
          <AlertDialog
            isOpen={isAsking}
            onOpenChange={setIsAsking}
            title={copy.removeTitle}
            description={copy.removeText}
            actionLabel={copy.remove}
            onAction={() => void act(onRemove)}
          />
        </HStack>
      )}
    </VStack>
  );
}

interface ReactionsProps {
  tallies: readonly ReactionTally[];
  mayReact: boolean;
  onReact: (reaction: Reaction | typeof NO_REACTION) => void;
}

const labelOf = (reaction: Reaction, count: number) =>
  count === 0
    ? copy.reactions[reaction]
    : `${copy.reactions[reaction]} ${count}`;

/** One reaction per member: choosing one's own again takes it back. */
export function Reactions({ tallies, mayReact, onReact }: ReactionsProps) {
  const tallyOf = (reaction: Reaction) =>
    tallies.find((t) => t.reaction === reaction);
  if (!mayReact) {
    return (
      <HStack gap={2}>
        {tallies.map((t) => (
          <Token
            key={t.reaction}
            label={labelOf(t.reaction, t.count)}
            size="sm"
          />
        ))}
      </HStack>
    );
  }
  return (
    <HStack gap={2} aria-label={copy.reactionsLabel}>
      {REACTIONS.map((reaction) => {
        const tally = tallyOf(reaction);
        const isMine = tally?.isMine === true;
        return (
          <Button
            key={reaction}
            label={labelOf(reaction, tally?.count ?? 0)}
            size="sm"
            variant={isMine ? "primary" : "ghost"}
            onClick={() => onReact(isMine ? NO_REACTION : reaction)}
          />
        );
      })}
    </HStack>
  );
}
