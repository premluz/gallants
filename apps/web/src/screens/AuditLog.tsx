// The audit log's rows and filters (ADR-028, decisions 7 and 8): who did what, when,
// on which item, and to whom the Keep first delivered it. Never what it said.
import { List, ListItem } from "@astryxdesign/core/List";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import { AUDIT_COPY, eventName } from "../audit/auditCopy.ts";
import {
  type AuditFilter,
  filterEntries,
  NO_FILTER,
  SINCE_DAYS,
} from "../audit/auditFilter.ts";
import type { AuditEntry } from "../store/auditMessages.ts";

const copy = AUDIT_COPY;
const ANY = "";
const ITEM_SHOWN = 8;

const option = (value: string, label: string) => ({ value, label });
const orNull = (value: string | null) =>
  value === null || value === ANY ? null : value;

function rowText(entry: AuditEntry): string {
  const when = new Date(entry.createdAt).toLocaleString();
  const item = entry.entity.slice(0, ITEM_SHOWN);
  const names = entry.deliveredTo.map((d) => d.name ?? copy.someone);
  const delivered =
    names.length === 0 ? "" : ` · ${copy.deliveredTo(names.join(", "))}`;
  return `${entry.authorName ?? copy.someone} · ${when} · ${item}${delivered}`;
}

function Filters({
  entries,
  filter,
  onChange,
}: {
  entries: readonly AuditEntry[];
  filter: AuditFilter;
  onChange: (next: AuditFilter) => void;
}) {
  const authors = new Map(entries.map((e) => [e.author, e.authorName]));
  const types = [...new Set(entries.map((e) => e.type))].sort();
  return (
    <VStack gap={2}>
      <Selector
        label={copy.filters.who}
        options={[
          option(ANY, copy.filters.anyone),
          ...[...authors].map(([key, name]) =>
            option(key, name ?? copy.someone),
          ),
        ]}
        value={filter.who ?? ANY}
        onChange={(who) => onChange({ ...filter, who: orNull(who) })}
      />
      <Selector
        label={copy.filters.what}
        options={[
          option(ANY, copy.filters.anything),
          ...types.map((type) => option(type, eventName(type))),
        ]}
        value={filter.what ?? ANY}
        onChange={(what) => onChange({ ...filter, what: orNull(what) })}
      />
      <Selector
        label={copy.filters.since}
        options={[
          option(ANY, copy.filters.anytime),
          ...SINCE_DAYS.map((days) =>
            option(String(days), copy.filters.days(days)),
          ),
        ]}
        value={filter.sinceDays === null ? ANY : String(filter.sinceDays)}
        onChange={(since) => {
          const days = SINCE_DAYS.find((d) => String(d) === since) ?? null;
          onChange({ ...filter, sinceDays: days });
        }}
      />
      <TextInput
        label={copy.filters.entity}
        value={filter.entity}
        onChange={(entity) => onChange({ ...filter, entity })}
      />
    </VStack>
  );
}

export function AuditLog({ entries }: { entries: readonly AuditEntry[] }) {
  const [filter, setFilter] = useState<AuditFilter>(NO_FILTER);
  const shown = filterEntries(entries, filter, Date.now());
  return (
    <VStack gap={3}>
      <Filters entries={entries} filter={filter} onChange={setFilter} />
      {shown.length === 0 ? (
        <Text type="supporting">{copy.empty}</Text>
      ) : (
        <List>
          {shown.map((entry) => (
            <ListItem
              key={entry.id}
              label={eventName(entry.type)}
              description={<Text type="supporting">{rowText(entry)}</Text>}
            />
          ))}
        </List>
      )}
    </VStack>
  );
}
