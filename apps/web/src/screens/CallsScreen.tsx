import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import {
  MetadataList,
  MetadataListItem,
} from "@astryxdesign/core/MetadataList";
import { Text } from "@astryxdesign/core/Text";
import { Timestamp } from "@astryxdesign/core/Timestamp";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import { COPY } from "../copy.ts";
import { CALLS, type Call, type CallUrgency } from "../fixtures.ts";
import { loadOffers, toggleOffer } from "./callOffers.ts";
import { MySummonses } from "./MySummonses.tsx";

// Urgency is always spelled out in the token's label; the color only reinforces it
// (REQ-138: no information by color alone).
const URGENCY_COLOR = {
  urgent: "red",
  soon: "orange",
  flexible: "gray",
} as const satisfies Record<CallUrgency, string>;

interface CallCardProps {
  call: Call;
  isOffered: boolean;
  onToggleOffer: (callId: string) => void;
}

function CallCard({ call, isOffered, onToggleOffer }: CallCardProps) {
  const copy = COPY.calls;
  return (
    <Card>
      <VStack gap={3}>
        <VStack gap={1} hAlign="start">
          <Token
            label={copy.urgency[call.urgency]}
            color={URGENCY_COLOR[call.urgency]}
            size="sm"
          />
          <Heading level={3}>{call.title}</Heading>
        </VStack>
        <Text as="p">{call.summary}</Text>
        <MetadataList orientation="horizontal">
          <MetadataListItem label={copy.needs}>{call.craft}</MetadataListItem>
          <MetadataListItem label={copy.where}>{call.area}</MetadataListItem>
          <MetadataListItem label={copy.when}>
            <Timestamp value={call.postedAt} format="auto" />
          </MetadataListItem>
        </MetadataList>
        {isOffered && (
          <VStack gap={1} hAlign="start">
            <Token label={copy.offered} color="green" size="sm" />
            <Text type="supporting" color="secondary">
              {copy.offeredNote}
            </Text>
          </VStack>
        )}
        <HStack hAlign="end">
          <Button
            label={isOffered ? copy.withdraw : copy.answer}
            variant={isOffered ? "secondary" : "primary"}
            onClick={() => onToggleOffer(call.id)}
          />
        </HStack>
      </VStack>
    </Card>
  );
}

export function CallsScreen() {
  const [offers, setOffers] = useState(() => loadOffers(window.localStorage));
  const handleToggleOffer = (callId: string) => {
    setOffers((current) => toggleOffer(window.localStorage, current, callId));
  };
  return (
    <VStack gap={4}>
      <MySummonses />
      <Heading level={2}>{COPY.calls.heading}</Heading>
      {CALLS.map((call) => (
        <CallCard
          key={call.id}
          call={call}
          isOffered={offers.has(call.id)}
          onToggleOffer={handleToggleOffer}
        />
      ))}
    </VStack>
  );
}
