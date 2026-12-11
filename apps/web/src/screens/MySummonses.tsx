import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { accountService } from "../account/service.ts";
import { CraftListContext, useCraftList } from "../account/useCraftList.ts";
import { COPY } from "../copy.ts";
import { DISPATCH_COPY } from "../dispatch/dispatchCopy.ts";
import {
  type SyncOutcome,
  useMySummonses,
} from "../dispatch/useMySummonses.ts";
import { MySummons } from "./MySummons.tsx";

const copy = DISPATCH_COPY.mine;
const SYNC_TEXT: Readonly<Record<SyncOutcome, string | null>> = {
  idle: null,
  syncing: COPY.sync.syncing,
  done: COPY.sync.done,
  failed: COPY.sync.failed,
};

function Problem({ message }: { message: string }) {
  return (
    <Banner status="error" title={copy.failedTitle} description={message} />
  );
}

/** The Summonses sent to this device's personas, in every Circle (REQ-089). */
export function MySummonses() {
  const { state, failed, sync, run, syncNow } = useMySummonses();
  const { list } = useCraftList(accountService());
  if (state.status === "loading") return <Spinner label={copy.heading} />;
  if (state.status === "no_account") return null;
  if (state.status === "failed") return <Problem message={state.message} />;
  const syncText = SYNC_TEXT[sync];
  return (
    <CraftListContext.Provider value={list}>
      <VStack gap={3}>
        <Heading level={2}>{copy.heading}</Heading>
        <Text type="supporting">{copy.intro}</Text>
        {failed !== null && <Problem message={failed} />}
        {state.items.length === 0 && <Text type="supporting">{copy.none}</Text>}
        {state.items.map((item) => (
          <MySummons
            key={item.summons.entity}
            item={item}
            run={(work) => void run(work)}
          />
        ))}
        {syncText !== null && <Text type="supporting">{syncText}</Text>}
        <HStack hAlign="end">
          <Button label={COPY.sync.now} onClick={() => void syncNow()} />
        </HStack>
      </VStack>
    </CraftListContext.Provider>
  );
}
