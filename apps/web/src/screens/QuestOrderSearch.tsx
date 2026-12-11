// The Keep's search (ADR-026, decisions 4 and 9): the same filters, plus what Circles
// this persona is not in listed for the whole Order. It needs a connection; offline
// the failure is told and the device's own results stay.
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { Hex, Listing } from "@gallants/protocol";
import { useState } from "react";
import { questService } from "../account/service.ts";
import { kmBetween } from "../quests/distance.ts";
import { QUEST_COPY } from "../quests/questCopy.ts";

const copy = QUEST_COPY.order;

type Found =
  | { status: "idle" }
  | { status: "failed"; message: string }
  | { status: "found"; listings: Listing[] };

interface OrderSearchProps {
  persona: Hex;
  params: URLSearchParams;
  from: string | null;
}

function rowOf(listing: Listing, from: string | null): string {
  const kind = QUEST_COPY.kinds[listing.kind];
  if (from === null) return kind;
  return `${kind} · ${QUEST_COPY.distance(kmBetween(from, listing.cell))}`;
}

export function QuestOrderSearch({ persona, params, from }: OrderSearchProps) {
  const [found, setFound] = useState<Found>({ status: "idle" });
  const search = async () => {
    try {
      const listings = await questService().searchKeep(persona, params);
      setFound({ status: "found", listings });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setFound({ status: "failed", message });
    }
  };
  return (
    <VStack gap={2}>
      <Button label={copy.search} onClick={() => void search()} />
      <Text type="supporting">{copy.hint}</Text>
      {found.status === "failed" && (
        <Banner status="error" title={found.message} />
      )}
      {found.status === "found" && (
        <VStack gap={2}>
          <Heading level={3}>{copy.heading}</Heading>
          {found.listings.length === 0 ? (
            <Text type="supporting">{copy.none}</Text>
          ) : (
            <List hasDividers aria-label={copy.heading}>
              {found.listings.map((listing) => (
                <ListItem
                  key={listing.entity}
                  label={listing.title}
                  description={rowOf(listing, from)}
                />
              ))}
            </List>
          )}
        </VStack>
      )}
    </VStack>
  );
}
