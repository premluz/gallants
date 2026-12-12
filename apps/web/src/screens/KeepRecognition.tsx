// Founding approvals (ADR-028, decision 13): a Seneschal pastes a founder's
// recognition code and signs `circle.recognized`, kept here until the next sync.
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import { keepService } from "../account/consoleServices.ts";
import { CIRCLE_COPY } from "../circles/circleCopy.ts";
import { KEEP_COPY } from "../keep/keepCopy.ts";
import type { Recognized } from "../store/keepMessages.ts";
import type { Act } from "./ChronicleParts.tsx";

const copy = KEEP_COPY.recognize;

interface RecognitionProps {
  recognized: Recognized[];
  act: Act;
}

export function KeepRecognition({ recognized, act }: RecognitionProps) {
  const [code, setCode] = useState("");
  const approve = () =>
    act(async () => {
      await keepService().recognize(code);
      setCode("");
    });
  return (
    <VStack gap={3}>
      <Heading level={3}>{copy.heading}</Heading>
      <Text type="supporting">{copy.hint}</Text>
      <TextArea label={copy.code} value={code} onChange={setCode} />
      <HStack hAlign="end">
        <Button label={copy.approve} onClick={() => void approve()} />
      </HStack>
      <Heading level={4}>{copy.recognized}</Heading>
      {recognized.length === 0 ? (
        <Text as="p">{copy.none}</Text>
      ) : (
        <List hasDividers aria-label={copy.recognized}>
          {recognized.map(({ foundingKey, kind }) => (
            <ListItem
              key={foundingKey}
              label={CIRCLE_COPY.kinds[kind]}
              description={foundingKey}
            />
          ))}
        </List>
      )}
    </VStack>
  );
}
