// Web push for this device (ADR-029, decisions 5, 10 and 11): one switch, what a wake
// carries, and what the Keep can link when it is on.
import { Heading } from "@astryxdesign/core/Heading";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { NOTICE_COPY } from "../notices/noticeCopy.ts";

const copy = NOTICE_COPY.push;

type Props = {
  isOn: boolean;
  canPush: boolean;
  onChange: (isOn: boolean) => void;
};

export function PushCard({ isOn, canPush, onChange }: Props) {
  return (
    <VStack gap={3}>
      <Heading level={3}>{copy.heading}</Heading>
      <Text type="supporting">{copy.hint}</Text>
      {canPush ? (
        <Switch label={copy.isOn} value={isOn} onChange={onChange} />
      ) : (
        <Text as="p">{copy.unsupported}</Text>
      )}
      <Text type="supporting">{copy.link}</Text>
      <Text type="supporting">{copy.offline}</Text>
    </VStack>
  );
}
