// The Chronicle: news and posts from the Order and this device's Circles, read and
// written offline and carried by sync (ADR-025; PRIN-002).
import { Banner } from "@astryxdesign/core/Banner";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { Timestamp } from "@astryxdesign/core/Timestamp";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import { type CraftList, craftLabel } from "../account/craftList.ts";
import { accountService } from "../account/service.ts";
import { useCraftList } from "../account/useCraftList.ts";
import { CHRONICLE_COPY } from "../chronicle/chronicleCopy.ts";
import { useChronicle } from "../chronicle/useChronicle.ts";
import type { ChronicleView, NoticeView } from "../store/chronicleMessages.ts";
import { ChronicleComposer, scopeLabel } from "./ChronicleComposer.tsx";
import type { Act } from "./ChronicleParts.tsx";
import { ChroniclePost } from "./ChroniclePost.tsx";
import { isoOf } from "./ChronicleThread.tsx";

const copy = CHRONICLE_COPY;
const NOTICES = "notices";
const ALL = "";

type Filter = { scope: string; kind: string };

function NoticeCard({ notice, list }: { notice: NoticeView; list: CraftList }) {
  return (
    <Card>
      <HStack gap={2} vAlign="center" hAlign="between">
        <HStack gap={2} vAlign="center">
          <Token label={copy.notices[notice.about]} size="sm" />
          <Text>
            {copy.notice(
              notice.count,
              craftLabel(list, notice.craft),
              notice.cell,
            )}
          </Text>
        </HStack>
        <Timestamp value={isoOf(notice.createdAt)} format="auto" />
      </HStack>
    </Card>
  );
}

function Filters({
  view,
  filter,
  onChange,
}: {
  view: ChronicleView;
  filter: Filter;
  onChange: (filter: Filter) => void;
}) {
  const kinds = [
    { value: "news", label: copy.kinds.news },
    { value: "member", label: copy.kinds.member },
    { value: NOTICES, label: copy.filters.notices },
  ];
  return (
    <HStack gap={2} wrap="wrap">
      <Selector
        hasClear
        isOptional
        label={copy.filters.circle}
        options={view.scopes.map((s) => ({
          value: s.scope,
          label: scopeLabel(s),
        }))}
        value={filter.scope}
        onChange={(scope) => onChange({ ...filter, scope: scope ?? ALL })}
      />
      <Selector
        hasClear
        isOptional
        label={copy.filters.kind}
        options={kinds}
        value={filter.kind}
        onChange={(kind) => onChange({ ...filter, kind: kind ?? ALL })}
      />
    </HStack>
  );
}

function Feed({ view, act }: { view: ChronicleView; act: Act }) {
  const [filter, setFilter] = useState<Filter>({ scope: ALL, kind: ALL });
  const { list } = useCraftList(accountService());
  const inScope = (scope: string) =>
    filter.scope === ALL || filter.scope === scope;
  const posts = view.posts.filter(
    (p) => inScope(p.scope) && (filter.kind === ALL || filter.kind === p.kind),
  );
  const notices = view.notices.filter(
    (n) => inScope(n.scope) && (filter.kind === ALL || filter.kind === NOTICES),
  );
  const rightsIn = (scope: string) =>
    view.scopes.find((s) => s.scope === scope);
  return (
    <VStack gap={4}>
      <ChronicleComposer scopes={view.scopes} act={act} />
      <Filters view={view} filter={filter} onChange={setFilter} />
      {posts.length + notices.length === 0 && (
        <Text type="supporting">{copy.empty}</Text>
      )}
      {posts.map((post) => (
        <ChroniclePost
          key={post.entity}
          post={post}
          rights={rightsIn(post.scope)}
          where={rightsIn(post.scope)?.name ?? ""}
          act={act}
        />
      ))}
      {notices.map((notice) => (
        <NoticeCard key={notice.entity} notice={notice} list={list} />
      ))}
    </VStack>
  );
}

export function ChronicleScreen() {
  const { state, failed, run } = useChronicle();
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
      {state.status === "ready" && <Feed view={state.view} act={run} />}
    </VStack>
  );
}
