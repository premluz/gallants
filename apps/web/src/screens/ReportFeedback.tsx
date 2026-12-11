import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import { DISPATCH_COPY } from "../dispatch/dispatchCopy.ts";
import type { Feedback } from "../reports/visitorFeedback.ts";

const copy = DISPATCH_COPY.feedback;

interface ReportFeedbackProps {
  isSending: boolean;
  onSend: (feedback: Feedback) => void;
}

/** The reporter says whether help arrived (REQ-083); a Deed is recorded on a yes. */
export function ReportFeedback({ isSending, onSend }: ReportFeedbackProps) {
  const [note, setNote] = useState("");
  return (
    <VStack gap={3}>
      <Heading level={3}>{copy.heading}</Heading>
      <Text type="supporting">{copy.hint}</Text>
      <TextArea label={copy.note} value={note} onChange={setNote} isOptional />
      <HStack gap={3} hAlign="end" wrap="wrap">
        <Button
          label={copy.no}
          isDisabled={isSending}
          onClick={() => onSend({ helped: false, note })}
        />
        <Button
          label={copy.yes}
          variant="primary"
          isLoading={isSending}
          onClick={() => onSend({ helped: true, note })}
        />
      </HStack>
    </VStack>
  );
}
