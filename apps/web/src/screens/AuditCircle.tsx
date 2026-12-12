// One Circle a Steward audits (ADR-028, decisions 7, 12 and 14): when its log last
// synced, a sync, the export, and the overview with small cells hidden.
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import {
  MetadataList,
  MetadataListItem,
} from "@astryxdesign/core/MetadataList";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { ShownCount } from "@gallants/protocol";
import { useState } from "react";
import { auditService } from "../account/consoleServices.ts";
import { AUDIT_COPY, eventName } from "../audit/auditCopy.ts";
import type { AuditRights, Overview } from "../store/auditMessages.ts";
import type { Act } from "./ChronicleParts.tsx";

const copy = AUDIT_COPY;
const HOUR_MS = 3_600_000;
const EXPORT_FILE = "circle-export.ndjson";

const countText = (count: ShownCount) =>
  count === "fewer_than_5" ? copy.overview.fewer : String(count);

const ndjsonHref = (lines: string) =>
  `data:application/x-ndjson;charset=utf-8,${encodeURIComponent(lines)}`;

function OverviewList({ overview }: { overview: Overview }) {
  const first = overview.firstAssessment;
  return (
    <VStack gap={2}>
      <Heading level={4}>{copy.overview.heading}</Heading>
      <MetadataList>
        {overview.reports.map(({ state, count }) => (
          <MetadataListItem key={state} label={eventName(state)}>
            {countText(count)}
          </MetadataListItem>
        ))}
        <MetadataListItem label={copy.overview.firstAssessment}>
          {first === "fewer_than_5"
            ? copy.overview.fewer
            : copy.overview.hours(Math.round(first / HOUR_MS))}
        </MetadataListItem>
        <MetadataListItem label={copy.overview.callsClosed}>
          {countText(overview.callsClosed)}
        </MetadataListItem>
        <MetadataListItem label={copy.overview.gallants}>
          {countText(overview.gallantsWithDeed)}
        </MetadataListItem>
      </MetadataList>
      <Text type="supporting">{copy.overview.keepCounts}</Text>
    </VStack>
  );
}

interface AuditCircleProps {
  rights: AuditRights;
  overview: Overview | undefined;
  act: Act;
}

export function AuditCircle({ rights, overview, act }: AuditCircleProps) {
  const [lines, setLines] = useState<string | null>(null);
  const service = auditService();
  const synced = rights.syncedAt;
  return (
    <Card>
      <VStack gap={3}>
        <Heading level={3}>{rights.name}</Heading>
        <Text type="supporting">
          {synced === null
            ? copy.neverSynced
            : copy.synced(new Date(synced).toLocaleString())}
        </Text>
        <HStack gap={2} wrap="wrap" vAlign="center">
          <Button
            label={copy.sync}
            onClick={() => void act(() => service.sync(rights))}
          />
          <Button
            variant="secondary"
            label={copy.exportLabel}
            onClick={() =>
              void act(async () => setLines(await service.exportCircle(rights)))
            }
          />
          {lines !== null && (
            <Link href={ndjsonHref(lines)} download={EXPORT_FILE}>
              {EXPORT_FILE}
            </Link>
          )}
        </HStack>
        <Text type="supporting">{copy.exportHint}</Text>
        {overview !== undefined && <OverviewList overview={overview} />}
      </VStack>
    </Card>
  );
}
