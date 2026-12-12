// The notifications list (ADR-029, decision 1): newest first, new ones marked. Each says
// its type and where; the screens of each feature give the detail.
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { Timestamp } from "@astryxdesign/core/Timestamp";
import { VStack } from "@astryxdesign/core/VStack";
import { NOTICE_COPY } from "../notices/noticeCopy.ts";
import type { CircleName } from "../notices/noticeService.ts";
import type { NoticeItem } from "../store/noticeMessages.ts";
import { isoOf } from "./ChronicleThread.tsx";

const copy = NOTICE_COPY;

type Props = {
  items: NoticeItem[];
  circles: CircleName[];
  onReadAll: () => void;
};

export function NoticeList({ items, circles, onReadAll }: Props) {
  if (items.length === 0) return <Text as="p">{copy.none}</Text>;
  const names = new Map(circles.map((c) => [c.scope, c.name]));
  const where = (scope: string) => {
    const name = names.get(scope);
    return name === undefined ? copy.inOrder : copy.where(name);
  };
  return (
    <VStack gap={3}>
      <List hasDividers aria-label={copy.heading}>
        {items.map((item) => (
          <ListItem
            key={item.key}
            label={copy.text[item.type]}
            description={
              <>
                {where(item.scope)} ·{" "}
                <Timestamp value={isoOf(item.at)} format="auto" />
              </>
            }
            endContent={
              item.read ? null : <Badge variant="info" label={copy.unread} />
            }
          />
        ))}
      </List>
      {items.some((item) => !item.read) && (
        <Button label={copy.markRead} variant="secondary" onClick={onReadAll} />
      )}
    </VStack>
  );
}
