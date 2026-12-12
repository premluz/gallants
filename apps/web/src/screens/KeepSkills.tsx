// The Order's skill list (ADR-028, decision 13; SPEC-007): the entries the Order has
// added, and a form that signs one `skill.set`, kept here until the next sync.
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import { keepService } from "../account/consoleServices.ts";
import { FIELD } from "../account/craftList.ts";
import { KEEP_COPY } from "../keep/keepCopy.ts";
import { EMPTY_SKILL, type SkillDraft } from "../keep/skillEntry.ts";
import type { SkillsView } from "../store/skillMessages.ts";
import type { Act } from "./ChronicleParts.tsx";

const copy = KEEP_COPY.skills;

function Entries({ skills }: { skills: SkillsView }) {
  const entries = Object.entries(skills);
  if (entries.length === 0) return <Text as="p">{copy.none}</Text>;
  return (
    <List hasDividers aria-label={copy.heading}>
      {entries.map(([key, { fields }]) => (
        <ListItem
          key={key}
          label={fields[FIELD.label] ?? key}
          description={`${key} · ${copy.groupOf(fields[FIELD.group] ?? "")}`}
        />
      ))}
    </List>
  );
}

export function KeepSkills({ skills, act }: { skills: SkillsView; act: Act }) {
  const [draft, setDraft] = useState<SkillDraft>(EMPTY_SKILL);
  const set = (change: Partial<SkillDraft>) =>
    setDraft({ ...draft, ...change });
  const save = () =>
    act(async () => {
      await keepService().setSkill(draft);
      setDraft(EMPTY_SKILL);
    });
  return (
    <VStack gap={3}>
      <Heading level={3}>{copy.heading}</Heading>
      <Text type="supporting">{copy.hint}</Text>
      <Entries skills={skills} />
      <TextInput
        label={copy.key}
        description={copy.keyHint}
        value={draft.key}
        onChange={(key) => set({ key })}
      />
      <TextInput
        label={copy.label}
        value={draft.label}
        onChange={(label) => set({ label })}
      />
      <TextInput
        label={copy.group}
        value={draft.group}
        onChange={(group) => set({ group })}
      />
      <Switch
        label={copy.regulated}
        value={draft.isRegulated}
        onChange={(isRegulated) => set({ isRegulated })}
      />
      <Switch
        label={copy.retired}
        value={draft.isRetired}
        onChange={(isRetired) => set({ isRetired })}
      />
      <HStack hAlign="end">
        <Button label={copy.save} onClick={() => void save()} />
      </HStack>
    </VStack>
  );
}
