import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import { type Hex, rootSecretFromPhrase } from "@gallants/protocol";
import { useState } from "react";
import { COPY } from "../copy.ts";
import { BundleRestore } from "./BundleRestore.tsx";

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

type Method = "phrase" | "bundle";

function isMethod(value: string): value is Method {
  return value === "phrase" || value === "bundle";
}

/** REQ-032: either way back in, and plain words about there being no third. */
export function RestoreStep({ onBack, onRestore }: RestoreStepProps) {
  const copy = COPY.restore;
  const [method, setMethod] = useState<Method>("phrase");
  return (
    <VStack gap={4}>
      <Heading level={2}>{copy.heading}</Heading>
      <SegmentedControl
        label={copy.method}
        value={method}
        onChange={(value) => isMethod(value) && setMethod(value)}
      >
        <SegmentedControlItem value="phrase" label={copy.byPhrase} />
        <SegmentedControlItem value="bundle" label={copy.byBundle} />
      </SegmentedControl>
      {method === "phrase" ? (
        <PhraseRestore onBack={onBack} onRestore={onRestore} />
      ) : (
        <BundleRestore onBack={onBack} onRestore={onRestore} />
      )}
      <Text type="supporting" color="secondary">
        {copy.neither}
      </Text>
    </VStack>
  );
}

function PhraseRestore({ onBack, onRestore }: RestoreStepProps) {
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
