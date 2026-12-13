import { AppShell } from "@astryxdesign/core/AppShell";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { Theme } from "@astryxdesign/core/theme";
import { VStack } from "@astryxdesign/core/VStack";
import { useCallback, useEffect, useRef, useState } from "react";
import type { DeletionProgress } from "../account/accountDeletion.ts";
import { accountDeletion } from "../account/consoleServices.ts";
import { DELETION_COPY as copy } from "../account/deletionCopy.ts";
import { gallantsTheme } from "../theme.ts";

type Waiting = Extract<DeletionProgress, { isDone: false }>;
type State = { isTrying: boolean; isDone: boolean; last: Waiting | null };

const stopped = (reason: string): State => ({
  isTrying: false,
  isDone: false,
  last: { isDone: false, waiting: 0, reason },
});

/** Asks the Keep when opened, when the network returns and when the member says so. */
function useDeletion() {
  const [state, setState] = useState<State>({
    isTrying: false,
    isDone: false,
    last: null,
  });
  const isBusy = useRef(false);
  const attempt = useCallback(async () => {
    if (isBusy.current) return;
    isBusy.current = true;
    setState((current) => ({ ...current, isTrying: true }));
    try {
      const progress = await accountDeletion().finish();
      setState({
        isTrying: false,
        isDone: progress.isDone,
        last: progress.isDone ? null : progress,
      });
    } catch (error) {
      setState(stopped(error instanceof Error ? error.message : String(error)));
    } finally {
      isBusy.current = false;
    }
  }, []);
  useEffect(() => {
    void attempt();
    const onOnline = () => void attempt();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [attempt]);
  return { state, attempt };
}

/** All a device shows while its account is being deleted (ADR-034, decision 6). */
function DeletionWaiting() {
  const { state, attempt } = useDeletion();
  if (state.isDone) {
    return <Banner status="success" title={copy.done} collapsible={false} />;
  }
  const { last } = state;
  return (
    <VStack gap={4}>
      <Heading level={2}>{copy.waitingHeading}</Heading>
      <Text>{copy.waitingIntro}</Text>
      {last === null || last.waiting === 0 ? null : (
        <Text>{copy.waiting(last.waiting)}</Text>
      )}
      {last === null || last.reason === null ? null : (
        <Banner
          status="warning"
          title={copy.unreachable}
          description={last.reason}
          collapsible={false}
        />
      )}
      {state.isTrying ? (
        <Spinner label={copy.trying} />
      ) : (
        <HStack hAlign="end">
          <Button label={copy.retry} onClick={() => void attempt()} />
        </HStack>
      )}
    </VStack>
  );
}

/** The whole app while the account is being deleted: no tabs, nothing else to open. */
export function LeavingApp({ width }: { width: number }) {
  return (
    <Theme theme={gallantsTheme} mode="system">
      <AppShell height="fill">
        <Layout
          height="fill"
          contentWidth={width}
          content={
            <LayoutContent label={copy.waitingHeading}>
              <DeletionWaiting />
            </LayoutContent>
          }
        />
      </AppShell>
    </Theme>
  );
}
