import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import { type Hex, rootSecretFromPhrase } from "@gallants/protocol";
import { useState } from "react";
import { COPY } from "../copy.ts";

const PHRASE_ROWS = 4;

function secretOf(phrase: string): Hex | null {
  try {
    return rootSecretFromPhrase(phrase);
  } catch {
    // Every refusal means the same to the member: these are not the 24 words. The
    // reason would only help someone guessing a phrase.
    return null;
  }
}

interface RestoreStepProps {
  onBack: () => void;
  onRestore: (rootSecret: Hex) => Promise<void>;
}

export function RestoreStep({ onBack, onRestore }: RestoreStepProps) {
  const copy = COPY.restore;
  const [phrase, setPhrase] = useState("");
  const [isRefused, setRefused] = useState(false);
  const handleRestore = async () => {
    const rootSecret = secretOf(phrase);
    setRefused(rootSecret === null);
    if (rootSecret !== null) await onRestore(rootSecret);
  };
  // The words must never reach a spelling service, a keyboard dictionary or autofill.
  const field = {
    label: copy.phrase,
    description: copy.phraseDescription,
    value: phrase,
    onChange: setPhrase,
    rows: PHRASE_ROWS,
    hasSpellCheck: false,
    hasAutoCorrect: false,
    autoCapitalize: "none",
    autoComplete: "off",
  } as const;
  return (
    <VStack gap={4}>
      <Heading level={2}>{copy.heading}</Heading>
      <Text>{copy.intro}</Text>
      {isRefused ? (
        <TextArea
          {...field}
          status={{ type: "error", message: copy.refused }}
        />
      ) : (
        <TextArea {...field} />
      )}
      <HStack gap={2} hAlign="end">
        <Button label={copy.back} onClick={onBack} />
        <Button
          label={copy.restore}
          variant="primary"
          clickAction={handleRestore}
        />
      </HStack>
    </VStack>
  );
}
