// Quests and Musters: searched, proposed, joined and answered offline from what this
// device holds, carried by sync, with filters kept in the address (ADR-026; REQ-105;
// PRIN-002).
import { Banner } from "@astryxdesign/core/Banner";
import { Heading } from "@astryxdesign/core/Heading";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { accountService, questService } from "../account/service.ts";
import { useCraftList } from "../account/useCraftList.ts";
import { useDeviceView } from "../account/useDeviceView.ts";
import { QUEST_COPY } from "../quests/questCopy.ts";
import {
  type QuestFilters as Filters,
  filtersOf,
  hashOf,
  paramsOf,
  queryOf,
} from "../quests/questRoute.ts";
import { awaitingPublication, searchHeld } from "../quests/questSearch.ts";
import { useHash } from "../reports/useHash.ts";
import type { QuestsView } from "../store/questMessages.ts";
import type { Act } from "./ChronicleParts.tsx";
import { QuestFilters } from "./QuestFilters.tsx";
import { QuestOrderSearch } from "./QuestOrderSearch.tsx";
import { QuestProposal } from "./QuestProposal.tsx";
import { QuestResults } from "./QuestResults.tsx";

const copy = QUEST_COPY;
const loadView = () => questService().view();

/** Distances are measured from the chosen Circle's persona's area, else any held. */
function fromOf(view: QuestsView, filters: Filters): string | null {
  const scopes = view.scopes.filter(
    (s) => filters.circle === null || s.scope === filters.circle,
  );
  return scopes.find((s) => s.cell !== null)?.cell ?? null;
}

function Found({ view, act }: { view: QuestsView; act: Act }) {
  const filters = filtersOf(useHash());
  const { list } = useCraftList(accountService());
  const from = fromOf(view, filters);
  const results = searchHeld(view.items, queryOf(filters, from));
  const awaiting = awaitingPublication(view.items);
  const setFilters = (next: Filters) => window.location.replace(hashOf(next));
  const persona = view.scopes[0]?.persona;
  if (persona === undefined) return <Text as="p">{copy.noCircle}</Text>;
  const shown = { scopes: view.scopes, layout: filters.layout, list, act };
  return (
    <VStack gap={4}>
      <QuestProposal scopes={view.scopes} list={list} act={act} />
      {awaiting.length > 0 && (
        <VStack gap={2}>
          <Heading level={3}>{copy.awaiting}</Heading>
          <Text type="supporting">{copy.awaitingHint}</Text>
          <QuestResults items={awaiting} {...shown} />
        </VStack>
      )}
      <QuestFilters
        view={view}
        list={list}
        filters={filters}
        onChange={setFilters}
      />
      {results.length === 0 ? (
        <Text type="supporting">{copy.empty}</Text>
      ) : (
        <QuestResults items={results} {...shown} />
      )}
      <QuestOrderSearch
        persona={persona}
        params={paramsOf(filters, from)}
        from={from}
      />
    </VStack>
  );
}

export function QuestsScreen() {
  const { state, failed, run } = useDeviceView(loadView);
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
      {state.status === "ready" && <Found view={state.view} act={run} />}
    </VStack>
  );
}
