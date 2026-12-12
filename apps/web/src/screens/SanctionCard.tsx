// One sanction as its member, a Warden or a Steward reads it (ADR-028, decisions 4 and
// 6): the member appeals once; a Steward who did not impose it upholds or lifts it.
// An appeal no other Steward can review says that it waits.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import { moderationService } from "../account/consoleServices.ts";
import { MODERATION_COPY } from "../moderation/moderationCopy.ts";
import type {
  ModerationRights,
  SanctionItem,
} from "../store/moderationMessages.ts";
import type { Act } from "./ChronicleParts.tsx";

const copy = MODERATION_COPY.sanction;
const { pending } = MODERATION_COPY;

interface SanctionProps {
  sanction: SanctionItem;
  rights: ModerationRights;
  act: Act;
}

function Appeal({ sanction, rights, act }: SanctionProps) {
  const [text, setText] = useState("");
  const send = () =>
    act(() => moderationService().appeal(sanction, rights, text));
  return (
    <VStack gap={2}>
      <TextArea label={copy.appealText} value={text} onChange={setText} />
      <Button label={copy.appeal} onClick={() => void send()} />
    </VStack>
  );
}

function Review({ sanction, rights, act }: SanctionProps) {
  const [reason, setReason] = useState("");
  const decide = (upheld: boolean) =>
    act(() => moderationService().review(sanction, rights, upheld, reason));
  return (
    <VStack gap={2}>
      <TextArea label={copy.review} value={reason} onChange={setReason} />
      <HStack gap={2}>
        <Button label={copy.lift} onClick={() => void decide(false)} />
        <Button
          variant="secondary"
          label={copy.uphold}
          onClick={() => void decide(true)}
        />
      </HStack>
    </VStack>
  );
}

function Thread({ sanction }: { sanction: SanctionItem }) {
  const { appeal, review } = sanction;
  return (
    <VStack gap={1}>
      {appeal !== null && (
        <HStack gap={2} wrap="wrap">
          <Text>{copy.appealed(appeal.text)}</Text>
          {appeal.pending && <Token label={pending} size="sm" color="yellow" />}
        </HStack>
      )}
      {review !== null && (
        <HStack gap={2} wrap="wrap">
          <Text>
            {review.upheld
              ? copy.upheld(review.reason)
              : copy.lifted(review.reason)}
          </Text>
          {review.pending && <Token label={pending} size="sm" color="yellow" />}
        </HStack>
      )}
    </VStack>
  );
}

export function SanctionCard(props: SanctionProps) {
  const { sanction } = props;
  const until = sanction.until === null ? null : new Date(sanction.until);
  return (
    <Card>
      <VStack gap={3}>
        <HStack gap={2} wrap="wrap">
          <Token label={MODERATION_COPY.kinds[sanction.kind]} size="sm" />
          {sanction.pending && (
            <Token label={pending} size="sm" color="yellow" />
          )}
        </HStack>
        {sanction.memberName !== null && (
          <Text type="supporting">{copy.by(sanction.memberName)}</Text>
        )}
        <Text as="p">{sanction.reason}</Text>
        {until !== null && (
          <Text type="supporting">{copy.until(until.toLocaleString())}</Text>
        )}
        <Thread sanction={sanction} />
        {sanction.awaitsReviewer && (
          <Banner status="info" title={copy.awaits} />
        )}
        {sanction.mayAppeal && <Appeal {...props} />}
        {sanction.mayReview && <Review {...props} />}
      </VStack>
    </Card>
  );
}
