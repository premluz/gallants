// Flags one item to the Circle's Wardens and Stewards (ADR-028, decision 1). Any reader
// may flag; the flag is kept on the device and sent with the next sync.
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import { FLAG_REASONS, type FlagReason } from "@gallants/protocol";
import { useState } from "react";
import { moderationService } from "../account/consoleServices.ts";
import { MODERATION_COPY } from "../moderation/moderationCopy.ts";
import type { At } from "../moderation/moderationService.ts";
import type { Act } from "./ChronicleParts.tsx";

const copy = MODERATION_COPY;
const FIRST_REASON: FlagReason = "harm";
const OPTIONS = FLAG_REASONS.map((value) => ({
  value,
  label: copy.reasons[value],
}));

interface FlagButtonProps {
  at: At;
  /** The event id of the item, or a member's persona key. */
  target: string;
  act: Act;
}

export function FlagButton({ at, target, act }: FlagButtonProps) {
  const [isOpen, setOpen] = useState(false);
  const [reason, setReason] = useState<FlagReason>(FIRST_REASON);
  const [note, setNote] = useState("");
  if (!isOpen) {
    return (
      <Button
        variant="secondary"
        size="sm"
        label={copy.flag.open}
        onClick={() => setOpen(true)}
      />
    );
  }
  const send = () =>
    act(async () => {
      await moderationService().flag(at, target, reason, note);
      setOpen(false);
      setNote("");
    });
  return (
    <VStack gap={2}>
      <Text type="supporting">{copy.flag.hint}</Text>
      <Selector
        label={copy.flag.reason}
        options={OPTIONS}
        value={reason}
        onChange={(value) => {
          const next = FLAG_REASONS.find((known) => known === value);
          if (next !== undefined) setReason(next);
        }}
      />
      <TextArea label={copy.flag.note} value={note} onChange={setNote} />
      <HStack gap={2}>
        <Button label={copy.flag.send} onClick={() => void send()} />
        <Button
          variant="secondary"
          label={copy.flag.cancel}
          onClick={() => setOpen(false)}
        />
      </HStack>
    </VStack>
  );
}
