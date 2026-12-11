import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import type { Hex } from "@gallants/protocol";
import { useState } from "react";
import { DISPATCH_COPY } from "../dispatch/dispatchCopy.ts";
import type { SummonsView } from "../store/circleMessages.ts";
import { fieldError } from "./profileInputs.tsx";

const copy = DISPATCH_COPY.notes;

interface SummonsNotesProps {
  summons: SummonsView;
  me: Hex;
  onSend: (text: string) => void;
}

function Thread({ summons, me }: Pick<SummonsNotesProps, "summons" | "me">) {
  const who = (author: string) => {
    if (author === me) return copy.you;
    return author === summons.subject ? copy.gallant : copy.marshal;
  };
  if (summons.notes.length === 0) {
    return <Text type="supporting">{copy.none}</Text>;
  }
  return (
    <List hasDividers aria-label={copy.heading}>
      {summons.notes.map((note) => (
        <ListItem
          key={note.id}
          label={note.text}
          description={`${who(note.author)} · ${new Date(note.at).toLocaleString()}`}
        />
      ))}
    </List>
  );
}

/** The thread between the Marshals and one Gallant (REQ-147; ADR-023, decision 12). */
export function SummonsNotes({ summons, me, onSend }: SummonsNotesProps) {
  const [text, setText] = useState("");
  const [showProblem, setShowProblem] = useState(false);
  const isEmpty = text.trim() === "";
  const send = () => {
    setShowProblem(isEmpty);
    if (isEmpty) return;
    onSend(text.trim());
    setText("");
  };
  const status =
    showProblem && isEmpty ? { status: fieldError(copy.missing) } : {};
  return (
    <VStack gap={2}>
      <Heading level={4}>{copy.heading}</Heading>
      <Thread summons={summons} me={me} />
      <TextArea
        label={copy.label}
        value={text}
        onChange={setText}
        {...status}
      />
      <HStack hAlign="end">
        <Button label={copy.send} onClick={send} />
      </HStack>
    </VStack>
  );
}
