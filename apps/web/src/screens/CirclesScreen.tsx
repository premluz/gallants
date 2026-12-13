import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import { circleService } from "../account/service.ts";
import { CIRCLE_COPY } from "../circles/circleCopy.ts";
import type { CircleEntry } from "../circles/circleService.ts";
import { type CircleSync, useCircles } from "../circles/useCircles.ts";
import { FoundForm, JoinForm } from "./CircleForms.tsx";
import { CirclePage } from "./CirclePage.tsx";
import { OrderQueue } from "./OrderQueue.tsx";

const copy = CIRCLE_COPY;

function entryText(entry: CircleEntry): string {
  const kind = entry.kind === null ? copy.unrecognized : copy.kinds[entry.kind];
  const status = entry.status === null ? "" : ` · ${copy.status[entry.status]}`;
  return `${kind}${status} · ${copy.persona[entry.persona]}`;
}

function syncText(sync: CircleSync): string | null {
  if (sync.status !== "done") return null;
  return sync.summary.failed === null ? copy.synced : copy.syncFailed;
}

/** REQ-053: whether this device has reached its Keep stays in view. */
function SyncRow({ sync, onSync }: { sync: CircleSync; onSync: () => void }) {
  if (sync.status === "syncing")
    return <Spinner size="sm" label={copy.syncing} />;
  return (
    <HStack gap={2} vAlign="center" hAlign="between" wrap="wrap">
      <Text type="supporting" color="secondary">
        {syncText(sync) ?? ""}
      </Text>
      <Button label={copy.sync} variant="ghost" size="sm" onClick={onSync} />
    </HStack>
  );
}

export function CirclesScreen() {
  const { state, sync, syncNow, run } = useCircles();
  const [open, setOpen] = useState<CircleEntry | null>(null);
  if (state.status === "loading") return <Spinner label={copy.loading} />;
  if (state.status === "no_account") {
    return (
      <VStack gap={4}>
        <Heading level={2}>{copy.heading}</Heading>
        <Text>{copy.needAccount}</Text>
      </VStack>
    );
  }
  if (state.status === "failed") {
    return (
      <Banner
        status="error"
        title={copy.failedTitle}
        description={state.message}
      />
    );
  }
  const syncRow = <SyncRow sync={sync} onSync={() => void syncNow()} />;
  if (open !== null) {
    return (
      <VStack gap={4}>
        <CirclePage
          // A fresh page per Circle and per sync, so it reads what the sync brought.
          key={`${open.scope}-${sync.status}`}
          scope={open.scope}
          me={state.keys[open.persona]}
          onBack={() => setOpen(null)}
        />
        {syncRow}
      </VStack>
    );
  }
  const service = circleService();
  return (
    <VStack gap={6}>
      <Heading level={2}>{copy.heading}</Heading>
      {state.entries.length === 0 ? (
        <Text>{copy.none}</Text>
      ) : (
        <List hasDividers>
          {state.entries.map((entry) => (
            <ListItem
              key={entry.scope}
              label={entry.name === "" ? copy.unnamed : entry.name}
              description={<Text type="supporting">{entryText(entry)}</Text>}
              onClick={() => setOpen(entry)}
            />
          ))}
        </List>
      )}
      {syncRow}
      {/* A fresh queue per sync, so it reads what the sync brought. */}
      <OrderQueue key={sync.status} />
      <FoundForm
        onFound={(founding) => void run(() => service.found(founding))}
      />
      <JoinForm
        onJoin={(code, persona) => void run(() => service.join(code, persona))}
      />
    </VStack>
  );
}
