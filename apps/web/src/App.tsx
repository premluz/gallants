import { AppShell } from "@astryxdesign/core/AppShell";
import { Badge } from "@astryxdesign/core/Badge";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Layout, LayoutContent, LayoutHeader } from "@astryxdesign/core/Layout";
import { Link } from "@astryxdesign/core/Link";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Theme } from "@astryxdesign/core/theme";
import { VStack } from "@astryxdesign/core/VStack";
import { type ReactNode, useEffect, useState } from "react";
import { AppearanceControls, type ColorMode } from "./AppearanceControls.tsx";
import { AUDIT_COPY } from "./audit/auditCopy.ts";
import { CIRCLE_COPY } from "./circles/circleCopy.ts";
import { COPY } from "./copy.ts";
import { KEEP_COPY } from "./keep/keepCopy.ts";
import { MODERATION_COPY } from "./moderation/moderationCopy.ts";
import { NOTICE_COPY } from "./notices/noticeCopy.ts";
import { PUSH_OPENS } from "./notices/pushText.ts";
import { useUnread } from "./notices/useUnread.ts";
import { deletionMark } from "./platform/deviceWipe.ts";
import { UpdateNotice } from "./platform/UpdateNotice.tsx";
import { QUEST_COPY } from "./quests/questCopy.ts";
import { isQuestRoute } from "./quests/questRoute.ts";
import { REPORT_COPY } from "./reports/reportCopy.ts";
import { isReportRoute, REPORT_ROUTE } from "./reports/statusLink.ts";
import { useHash } from "./reports/useHash.ts";
import { AuditScreen } from "./screens/AuditScreen.tsx";
import { CallsScreen } from "./screens/CallsScreen.tsx";
import { ChronicleScreen } from "./screens/ChronicleScreen.tsx";
import { CirclesScreen } from "./screens/CirclesScreen.tsx";
import { LeavingApp } from "./screens/DeletionWaiting.tsx";
import { KeepScreen } from "./screens/KeepScreen.tsx";
import { ModerationScreen } from "./screens/ModerationScreen.tsx";
import { NotificationsScreen } from "./screens/NotificationsScreen.tsx";
import { ProfileScreen } from "./screens/ProfileScreen.tsx";
import { QuestsScreen } from "./screens/QuestsScreen.tsx";
import { ReportRoute } from "./screens/ReportRoute.tsx";
import { gallantsHighContrastTheme, gallantsTheme } from "./theme.ts";

const SCREEN_IDS = [
  "chronicle",
  "notifications",
  "quests",
  "profile",
  "circles",
  "calls",
  "moderation",
  "audit",
  "keep",
] as const;
type ScreenId = (typeof SCREEN_IDS)[number];
const SCREENS: Record<ScreenId, () => ReactNode> = {
  chronicle: ChronicleScreen,
  notifications: NotificationsScreen,
  quests: QuestsScreen,
  profile: ProfileScreen,
  circles: CirclesScreen,
  calls: CallsScreen,
  moderation: ModerationScreen,
  audit: AuditScreen,
  keep: KeepScreen,
};
const SCREEN_LABELS: Record<ScreenId, string> = {
  ...COPY.screens,
  circles: CIRCLE_COPY.tab,
  quests: QUEST_COPY.tab,
  moderation: MODERATION_COPY.tab,
  audit: AUDIT_COPY.tab,
  keep: KEEP_COPY.tab,
  notifications: NOTICE_COPY.tab,
};

const READABLE_WIDTH = 720;
/** An empty fragment: the app's tabs. */
const HOME_ROUTE = "#";

/** Into the public Report form (REQ-075) and back out of it. */
function ReportLink({ isOnReport }: { isOnReport: boolean }) {
  return isOnReport ? (
    <Link href={HOME_ROUTE}>{REPORT_COPY.back}</Link>
  ) : (
    <Link href={REPORT_ROUTE}>{REPORT_COPY.heading}</Link>
  );
}
const PREFERS_MORE_CONTRAST = "(prefers-contrast: more)";

/** Where an address opens: a Quest search, a wake's notifications, else the Chronicle. */
function firstScreen(): ScreenId {
  const { hash } = window.location;
  if (isQuestRoute(hash)) return "quests";
  return `/${hash}` === PUSH_OPENS ? "notifications" : "chronicle";
}

function isScreenId(value: string): value is ScreenId {
  return (SCREEN_IDS as readonly string[]).includes(value);
}

/** A device deleting its account shows only that it is waiting (ADR-034, decision 6). */
export function App() {
  const [isLeaving] = useState(() => deletionMark(window.localStorage).isSet());
  return isLeaving ? <LeavingApp width={READABLE_WIDTH} /> : <Tabs />;
}

function Tabs() {
  // A Quest search's address opens on its tab, filters and all (REQ-105).
  const [screen, setScreen] = useState<ScreenId>(() => firstScreen());
  const [mode, setMode] = useState<ColorMode>("system");
  const [isHighContrast, setHighContrast] = useState(
    () => window.matchMedia(PREFERS_MORE_CONTRAST).matches,
  );
  const handleScreen = (value: string) => {
    if (!isScreenId(value)) {
      throw new Error(`Unknown screen from TabList: ${value}`);
    }
    setScreen(value);
  };
  const Screen = SCREENS[screen];
  const hash = useHash();
  const isOnReport = isReportRoute(hash);
  // A wake opened while the app was open moves it to the tab (ADR-029, decision 7).
  useEffect(() => {
    if (`/${hash}` === PUSH_OPENS) setScreen("notifications");
  }, [hash]);
  const unread = useUnread(screen);
  const badgeOf = (id: ScreenId) =>
    id === "notifications" && unread > 0 ? (
      <Badge variant="info" label={NOTICE_COPY.badge(unread)} />
    ) : undefined;

  return (
    <Theme
      theme={isHighContrast ? gallantsHighContrastTheme : gallantsTheme}
      mode={mode}
    >
      {/* Theme sets tokens but paints no page; AppShell paints the theme's page color. */}
      <AppShell height="fill">
        <Layout
          height="fill"
          contentWidth={READABLE_WIDTH}
          header={
            <LayoutHeader hasDivider label={COPY.appName}>
              <VStack gap={3}>
                <UpdateNotice />
                <HStack gap={3} vAlign="center" hAlign="between" wrap="wrap">
                  <Heading level={1}>{COPY.appName}</Heading>
                  <AppearanceControls
                    mode={mode}
                    onModeChange={setMode}
                    isHighContrast={isHighContrast}
                    onHighContrastChange={setHighContrast}
                  />
                </HStack>
                <ReportLink isOnReport={isOnReport} />
                {isOnReport ? null : (
                  <TabList
                    value={screen}
                    onChange={handleScreen}
                    role="tablist"
                  >
                    {SCREEN_IDS.map((id) => (
                      <Tab
                        key={id}
                        value={id}
                        label={SCREEN_LABELS[id]}
                        endContent={badgeOf(id)}
                      />
                    ))}
                  </TabList>
                )}
              </VStack>
            </LayoutHeader>
          }
          content={
            isOnReport ? (
              <LayoutContent label={REPORT_COPY.heading}>
                <ReportRoute hash={hash} />
              </LayoutContent>
            ) : (
              <LayoutContent role="tabpanel" label={SCREEN_LABELS[screen]}>
                <Screen />
              </LayoutContent>
            )
          }
        />
      </AppShell>
    </Theme>
  );
}
