import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { Hex } from "@gallants/protocol";
import { useState } from "react";
import { accountService } from "../account/service.ts";
import { CraftListContext, useCraftList } from "../account/useCraftList.ts";
import { DISPATCH_COPY } from "../dispatch/dispatchCopy.ts";
import type { CallView, CircleView } from "../store/circleMessages.ts";
import { callLine, callTitle, DispatchCall } from "./DispatchCall.tsx";

const copy = DISPATCH_COPY;

interface DispatchConsoleProps {
  view: CircleView;
  me: Hex;
  /** Runs a step, then reads the Chapter again; rejects when the step was not kept. */
  act: (work: () => Promise<unknown>) => Promise<void>;
  onBack: () => void;
}

/** Open Calls first, the longest open at the top. */
function queueOf(calls: readonly CallView[]): CallView[] {
  return [...calls].sort(
    (a, b) => Number(b.isOpen) - Number(a.isOpen) || a.opened - b.opened,
  );
}

/** Runs a step; a step that could not be kept is told, and the page stays. */
function useSteps(act: DispatchConsoleProps["act"]) {
  const [failed, setFailed] = useState<string | null>(null);
  const run = (work: () => Promise<unknown>) => {
    setFailed(null);
    void act(async () => {
      try {
        await work();
      } catch (error) {
        setFailed(error instanceof Error ? error.message : String(error));
      }
    });
  };
  return { failed, run };
}

/** The dispatch console (REQ-085 to REQ-092): the Chapter's Calls and their Summons. */
export function DispatchConsole({
  view,
  me,
  act,
  onBack,
}: DispatchConsoleProps) {
  const [open, setOpen] = useState<Hex | null>(null);
  const { failed, run } = useSteps(act);
  const { list } = useCraftList(accountService());
  // Read once per render: expiry and the candidates' availability follow this clock.
  const now = Date.now();
  const call = view.calls.find((c) => c.entity === open);
  if (call !== undefined) {
    return (
      <CraftListContext.Provider value={list}>
        <VStack gap={4}>
          {failed !== null && (
            <Banner
              status="error"
              title={copy.failedTitle}
              description={failed}
            />
          )}
          <DispatchCall
            view={view}
            call={call}
            me={me}
            now={now}
            run={run}
            onBack={() => setOpen(null)}
          />
        </VStack>
      </CraftListContext.Provider>
    );
  }
  return (
    <VStack gap={4}>
      <HStack>
        <Button label={copy.back} variant="ghost" onClick={onBack} />
      </HStack>
      <Heading level={2}>{copy.heading}</Heading>
      <Text>{copy.intro}</Text>
      {view.calls.length === 0 ? (
        <Text type="supporting">{copy.none}</Text>
      ) : (
        <List hasDividers aria-label={copy.heading}>
          {queueOf(view.calls).map((item) => (
            <ListItem
              key={item.entity}
              label={callTitle(item)}
              description={callLine(item, now)}
              onClick={() => setOpen(item.entity)}
            />
          ))}
        </List>
      )}
    </VStack>
  );
}
