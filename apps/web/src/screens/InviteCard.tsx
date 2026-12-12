// A Steward's invite code (ADR-020, decision 6), admitting up to the number of people
// it says (ADR-028, decision 11): one code for a list of people, ended by revoking the
// grant it cites. Signed on the device, so it is made offline.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import { MAX_INVITE_USES } from "@gallants/protocol";
import { useState } from "react";
import { circleService } from "../account/service.ts";
import { CIRCLE_COPY } from "../circles/circleCopy.ts";

const copy = CIRCLE_COPY.page;
const ONE = 1;

export function InviteCard({ scope }: { scope: string }) {
  const [code, setCode] = useState<string | null>(null);
  const [uses, setUses] = useState(ONE);
  const [failed, setFailed] = useState<string | null>(null);
  const create = () =>
    circleService()
      .invite(scope, uses)
      .then(setCode, (error: unknown) =>
        setFailed(error instanceof Error ? error.message : String(error)),
      );
  return (
    <VStack gap={2}>
      <Heading level={3}>{copy.inviteCode}</Heading>
      <Text type="supporting">{copy.inviteText}</Text>
      {failed !== null && (
        <Banner
          status="error"
          title={CIRCLE_COPY.failedTitle}
          description={failed}
        />
      )}
      <NumberInput
        label={copy.inviteUses}
        min={ONE}
        max={MAX_INVITE_USES}
        value={uses}
        onChange={setUses}
      />
      {code !== null && (
        <TextArea label={copy.inviteCode} value={code} isReadOnly />
      )}
      <HStack hAlign="end">
        <Button label={copy.invite} onClick={() => void create()} />
      </HStack>
    </VStack>
  );
}
