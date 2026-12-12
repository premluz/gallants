// The Keep's own state for a Seneschal (ADR-028, decision 13): hosted Circles with
// their recognition and storage, sync health, the last backup and the version. It is
// read from the Keep on request, so it needs a connection (PRIN-002).
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import {
  MetadataList,
  MetadataListItem,
} from "@astryxdesign/core/MetadataList";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import { keepService } from "../account/consoleServices.ts";
import { CIRCLE_COPY } from "../circles/circleCopy.ts";
import { KEEP_COPY } from "../keep/keepCopy.ts";
import type { HostedCircle, KeepStatus } from "../store/keepMessages.ts";
import type { Act } from "./ChronicleParts.tsx";

const copy = KEEP_COPY.status;

function Hosted({ circles }: { circles: HostedCircle[] }) {
  if (circles.length === 0) return <Text as="p">{copy.noCircles}</Text>;
  return (
    <List hasDividers aria-label={copy.circles}>
      {circles.map((circle) => (
        <ListItem
          key={circle.scope}
          label={
            circle.recognized === null
              ? copy.waitingCircle
              : CIRCLE_COPY.kinds[circle.recognized]
          }
          description={`${circle.scope} · ${copy.circle(circle.events, circle.bytes)}`}
        />
      ))}
    </List>
  );
}

function StatusList({ status }: { status: KeepStatus }) {
  const { lastBackup, version, sync } = status;
  return (
    <VStack gap={3}>
      <MetadataList>
        <MetadataListItem label={copy.version}>
          {version ?? copy.unknownVersion}
        </MetadataListItem>
        <MetadataListItem label={copy.lastBackup}>
          {lastBackup === null
            ? copy.unknownBackup
            : new Date(lastBackup).toLocaleString()}
        </MetadataListItem>
        <MetadataListItem label={copy.sessions}>
          {String(sync.sessions)}
        </MetadataListItem>
        <MetadataListItem label={copy.refusals}>
          {String(sync.refusals)}
        </MetadataListItem>
      </MetadataList>
      <Heading level={4}>{copy.circles}</Heading>
      <Hosted circles={status.circles} />
    </VStack>
  );
}

export function KeepStatusCard({ act }: { act: Act }) {
  const [status, setStatus] = useState<KeepStatus | null>(null);
  const read = () => act(async () => setStatus(await keepService().status()));
  return (
    <VStack gap={3}>
      <Heading level={3}>{copy.heading}</Heading>
      <Text type="supporting">{copy.offline}</Text>
      <HStack>
        <Button label={copy.read} onClick={() => void read()} />
      </HStack>
      {status !== null && <StatusList status={status} />}
    </VStack>
  );
}
