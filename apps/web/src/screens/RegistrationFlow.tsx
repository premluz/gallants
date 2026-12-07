import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import {
  generateRootSecret,
  type Hex,
  recoveryPhraseOf,
} from "@gallants/protocol";
import { useState } from "react";
import type { RegistrationInput } from "../account/profileFields.ts";
import { COPY } from "../copy.ts";
import {
  EMPTY_DRAFT,
  type RegistrationDraft,
  RegistrationForm,
} from "./RegistrationForm.tsx";
import { RestoreStep } from "./RestoreStep.tsx";

interface PhraseStepProps {
  rootSecret: Hex;
  onBack: () => void;
  onFinish: () => Promise<void>;
}

function PhraseStep({ rootSecret, onBack, onFinish }: PhraseStepProps) {
  const copy = COPY.phrase;
  const [isWritten, setWritten] = useState(false);
  // Numbered, because the order is part of the phrase and a word can appear twice.
  const numbered = recoveryPhraseOf(rootSecret)
    .split(" ")
    .map((word, index) => `${index + 1}. ${word}`);
  return (
    <VStack gap={4}>
      <Heading level={2}>{copy.heading}</Heading>
      <Banner
        status="warning"
        title={copy.warningTitle}
        description={copy.warning}
        collapsible={false}
      />
      <Card>
        <VStack gap={2}>
          <Text type="label">{copy.listLabel}</Text>
          <HStack gap={1} wrap="wrap">
            {numbered.map((label) => (
              <Token key={label} label={label} />
            ))}
          </HStack>
        </VStack>
      </Card>
      <CheckboxInput
        label={copy.confirm}
        value={isWritten}
        onChange={setWritten}
      />
      <HStack gap={2} hAlign="end">
        <Button label={copy.back} onClick={onBack} />
        <Button
          label={copy.finish}
          variant="primary"
          isDisabled={!isWritten}
          clickAction={onFinish}
        />
      </HStack>
    </VStack>
  );
}

type Step =
  | { name: "form"; draft: RegistrationDraft }
  | { name: "restore"; draft: RegistrationDraft }
  | {
      name: "phrase";
      draft: RegistrationDraft;
      input: RegistrationInput;
      rootSecret: Hex;
    };

interface RegistrationFlowProps {
  onRegister: (input: RegistrationInput, rootSecret: Hex) => Promise<void>;
  onRestore: (rootSecret: Hex) => Promise<void>;
}

export function RegistrationFlow(props: RegistrationFlowProps) {
  const { onRegister, onRestore } = props;
  const [step, setStep] = useState<Step>({ name: "form", draft: EMPTY_DRAFT });
  const toForm = () => setStep({ name: "form", draft: step.draft });
  if (step.name === "restore") {
    return <RestoreStep onBack={toForm} onRestore={onRestore} />;
  }
  if (step.name === "phrase") {
    return (
      <PhraseStep
        rootSecret={step.rootSecret}
        onBack={toForm}
        onFinish={() => onRegister(step.input, step.rootSecret)}
      />
    );
  }
  return (
    <VStack gap={4}>
      <Heading level={2}>{COPY.register.heading}</Heading>
      <Text>{COPY.register.intro}</Text>
      <RegistrationForm
        kind="masked"
        initial={step.draft}
        submitLabel={COPY.register.next}
        // The secret is made here and lives only in memory until the phrase is confirmed.
        onSubmit={(input, draft) =>
          setStep({
            name: "phrase",
            draft,
            input,
            rootSecret: generateRootSecret(),
          })
        }
      />
      <HStack hAlign="end">
        <Button
          label={COPY.register.haveAccount}
          variant="ghost"
          onClick={() => setStep({ name: "restore", draft: step.draft })}
        />
      </HStack>
    </VStack>
  );
}
