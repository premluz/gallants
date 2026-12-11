// Search results as a grid of cards or a list with distances (ADR-026, decision 10:
// the map waits for a tile source).
import { Grid } from "@astryxdesign/core/Grid";
import { List, ListItem } from "@astryxdesign/core/List";
import { VStack } from "@astryxdesign/core/VStack";
import type { CraftList } from "../account/craftList.ts";
import { QUEST_COPY } from "../quests/questCopy.ts";
import type { QuestLayout } from "../quests/questRoute.ts";
import type { QuestItem, QuestRights } from "../store/questMessages.ts";
import type { Act } from "./ChronicleParts.tsx";
import { QuestActions } from "./QuestActions.tsx";
import { distanceText, QuestCard } from "./QuestCard.tsx";

/** The narrowest a card may get before the grid drops a column. */
const CARD_MIN_WIDTH = 280;

interface ResultsProps {
  items: readonly QuestItem[];
  scopes: readonly QuestRights[];
  layout: QuestLayout;
  list: CraftList;
  act: Act;
}

function rowText(item: QuestItem, rights: QuestRights): string {
  const parts = [QUEST_COPY.kinds[item.kind], distanceText(item, rights.cell)];
  if (item.seat !== null) parts.push(QUEST_COPY.seats[item.seat]);
  return parts.join(" · ");
}

export function QuestResults({
  items,
  scopes,
  layout,
  list,
  act,
}: ResultsProps) {
  const rightsOf = (item: QuestItem) => {
    const rights = scopes.find((s) => s.scope === item.scope);
    if (rights === undefined) {
      throw new Error(`Quests: no rights held in ${item.scope}`);
    }
    return rights;
  };
  if (layout === "list") {
    return (
      <List hasDividers aria-label={QUEST_COPY.heading}>
        {items.map((item) => (
          <ListItem
            key={item.entity}
            label={item.title}
            description={rowText(item, rightsOf(item))}
            endContent={
              <QuestActions item={item} rights={rightsOf(item)} act={act} />
            }
          />
        ))}
      </List>
    );
  }
  return (
    <Grid columns={{ minWidth: CARD_MIN_WIDTH }} gap={3}>
      {items.map((item) => (
        <VStack key={item.entity}>
          <QuestCard
            item={item}
            rights={rightsOf(item)}
            list={list}
            act={act}
          />
        </VStack>
      ))}
    </Grid>
  );
}
