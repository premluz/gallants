// The notifications of this device's personas (ADR-029). Everything already synced reads
// offline, reminders included; opening the tab syncs once, as opening a wake does.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useEffect } from "react";
import { noticeService } from "../account/consoleServices.ts";
import { accountService } from "../account/service.ts";
import { useDeviceView } from "../account/useDeviceView.ts";
import { NOTICE_COPY } from "../notices/noticeCopy.ts";
import type { NoticesScreenView } from "../notices/noticeService.ts";
import { tellUnread } from "../notices/useUnread.ts";
import type { Act } from "./ChronicleParts.tsx";
import { NoticeList } from "./NoticeList.tsx";
import { NoticePrefsCard } from "./NoticePrefsCard.tsx";
import { PushCard } from "./PushCard.tsx";
import { QuietHoursCard } from "./QuietHoursCard.tsx";

const copy = NOTICE_COPY;
const loadView = () => noticeService().view();
/** A sync that cannot reach the Keep is reported in its summary, so this is all. */
const syncNow = () => accountService().sync(true);

function Notices({ view, act }: { view: NoticesScreenView; act: Act }) {
  const service = noticeService();
  const keys = view.items.filter((i) => !i.read).map((i) => i.key);
  return (
    <VStack gap={4}>
      <Button
        label={copy.sync}
        variant="secondary"
        onClick={() => void act(syncNow)}
      />
      <NoticeList
        items={view.items}
        circles={view.circles}
        onReadAll={() => void act(() => service.markRead(keys))}
      />
      <Card>
        <NoticePrefsCard
          prefs={view.prefs}
          circles={view.circles}
          onChange={(change) => void act(() => service.changePrefs(change))}
        />
      </Card>
      <Card>
        <QuietHoursCard
          prefs={view.prefs}
          onChange={(change) => void act(() => service.changePrefs(change))}
        />
      </Card>
      <Card>
        <PushCard
          isOn={view.prefs.isPushOn}
          canPush={view.canPush}
          onChange={(isOn) => void act(() => service.setPush(isOn))}
        />
      </Card>
    </VStack>
  );
}

export function NotificationsScreen() {
  const { state, failed, run } = useDeviceView(loadView);
  const isReady = state.status === "ready";
  // Once per opening: `isReady` stays true through the reloads that follow.
  useEffect(() => {
    if (isReady) void run(syncNow);
  }, [isReady, run]);
  const unread = state.status === "ready" ? state.view.unread : null;
  useEffect(() => {
    if (unread !== null) tellUnread(unread);
  }, [unread]);
  return (
    <VStack gap={4}>
      <Heading level={2}>{copy.heading}</Heading>
      <Text as="p" type="supporting">
        {copy.intro}
      </Text>
      {failed !== null && <Banner status="error" title={failed} />}
      {state.status === "loading" && <Spinner label={copy.loading} />}
      {state.status === "no_account" && <Text as="p">{copy.noAccount}</Text>}
      {state.status === "failed" && (
        <Banner
          status="error"
          title={copy.failed}
          description={state.message}
        />
      )}
      {state.status === "ready" && <Notices view={state.view} act={run} />}
    </VStack>
  );
}
