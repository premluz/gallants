// The notifications of this device's personas across what it holds (ADR-029, decision
// 1): the Order, each Circle a persona joined, and each where a Summons names one.
import { type Hex, ORDER_SCOPE } from "@gallants/protocol";
import type { DeviceNotice } from "@gallants/store";
import { type CircleSource, summonedElsewhere } from "./circleView.ts";
import type { NoticeItem, NoticesView } from "./noticeMessages.ts";

export type NoticeSource = {
  circles: CircleSource;
  joined: (persona: Hex) => string[];
  list: (scope: string, persona: Hex) => DeviceNotice[];
};

function scopesOf(source: NoticeSource, persona: Hex): string[] {
  const joined = source.joined(persona);
  const summoned = summonedElsewhere(source.circles, persona, joined);
  return [...new Set([ORDER_SCOPE, ...joined, ...summoned])];
}

/** Newest first; a notification both personas would get is listed once. */
export function noticesView(
  source: NoticeSource,
  personas: readonly Hex[],
): NoticesView {
  const byKey = new Map<string, NoticeItem>();
  for (const persona of personas) {
    for (const scope of scopesOf(source, persona)) {
      for (const notice of source.list(scope, persona)) {
        if (!byKey.has(notice.key))
          byKey.set(notice.key, { ...notice, persona });
      }
    }
  }
  const items = [...byKey.values()].sort((a, b) => b.at - a.at);
  return { items, unread: items.filter((item) => !item.read).length };
}
