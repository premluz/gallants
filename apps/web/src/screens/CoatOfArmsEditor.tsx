import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Selector } from "@astryxdesign/core/Selector";
import { VStack } from "@astryxdesign/core/VStack";
import type { PersonaKind } from "@gallants/protocol";
import { useContext, useState } from "react";
import { craftLabel } from "../account/craftList.ts";
import {
  aliasProblem,
  isCraftLevel,
  type ProfileChange,
  type ProfileSummary,
} from "../account/profileFields.ts";
import { CraftListContext } from "../account/useCraftList.ts";
import { COPY } from "../copy.ts";
import {
  Choice,
  cellOfPlace,
  craftSections,
  DisplayNameField,
  LEVEL_OPTIONS,
  PLACE_OPTIONS,
  placeOfCell,
} from "./profileInputs.tsx";
import {
  languagesOf,
  type Reach,
  ReachFields,
  radiusOfChoice,
} from "./ReachFields.tsx";

const copy = COPY.editor;

interface CraftDraft {
  craft: string;
  level: string | null;
}

interface Draft extends Reach {
  alias: string;
  placeId: string | null;
  crafts: readonly CraftDraft[];
}

/** Null until the draft is complete. An area the list does not know is kept as it is. */
function changeOf(draft: Draft, current: ProfileSummary): ProfileChange | null {
  const cell = cellOfPlace(draft.placeId) ?? current.cell;
  const crafts = draft.crafts.flatMap(({ craft, level }) =>
    level !== null && isCraftLevel(level) ? [{ craft, level }] : [],
  );
  const isComplete =
    aliasProblem(draft.alias) === null &&
    cell !== null &&
    crafts.length > 0 &&
    crafts.length === draft.crafts.length;
  const languages = languagesOf(draft.languages);
  const radius = radiusOfChoice(draft.radius);
  return isComplete
    ? { alias: draft.alias, cell, crafts, languages, radius }
    : null;
}

interface CraftRowsProps {
  crafts: readonly CraftDraft[];
  showProblems: boolean;
  onChange: (crafts: readonly CraftDraft[]) => void;
}

function CraftRows({ crafts, showProblems, onChange }: CraftRowsProps) {
  const list = useContext(CraftListContext);
  const setLevel = (craft: string, level: string | null) =>
    onChange(crafts.map((c) => (c.craft === craft ? { craft, level } : c)));
  return (
    <>
      {crafts.map(({ craft, level }) => (
        <HStack key={craft} gap={2} vAlign="end">
          <Choice
            label={craftLabel(list, craft)}
            missing={COPY.register.levelMissing}
            options={LEVEL_OPTIONS}
            value={level}
            showProblems={showProblems}
            onChange={(next) => setLevel(craft, next)}
          />
          <IconButton
            label={`${copy.remove} ${craftLabel(list, craft)}`}
            icon={<Icon icon="close" />}
            variant="ghost"
            onClick={() => onChange(crafts.filter((c) => c.craft !== craft))}
          />
        </HStack>
      ))}
      <Selector
        label={copy.addCraft}
        options={craftSections(
          list,
          crafts.map((c) => c.craft),
        )}
        hasClear
        hasSearch
        isOptional
        value={null}
        onChange={(craft) =>
          craft !== null && onChange([...crafts, { craft, level: null }])
        }
      />
    </>
  );
}

interface CoatOfArmsEditorProps {
  kind: PersonaKind;
  profile: ProfileSummary;
  onSave: (wanted: ProfileChange) => Promise<void>;
  onCancel: () => void;
}

export function CoatOfArmsEditor(props: CoatOfArmsEditorProps) {
  const { kind, profile, onSave, onCancel } = props;
  const [draft, setDraft] = useState<Draft>({
    alias: profile.alias,
    placeId: placeOfCell(profile.cell),
    crafts: profile.crafts,
    languages: profile.languages.join(" "),
    radius: profile.radius === null ? null : String(profile.radius),
  });
  const [showProblems, setShowProblems] = useState(false);
  const set = (change: Partial<Draft>) =>
    setDraft((current) => ({ ...current, ...change }));
  const handleSave = async () => {
    const wanted = changeOf(draft, profile);
    setShowProblems(wanted === null);
    if (wanted !== null) await onSave(wanted);
  };
  return (
    <VStack gap={4}>
      <Heading level={2}>{copy.heading}</Heading>
      {showProblems && draft.crafts.length === 0 && (
        <Banner status="error" title={copy.noCrafts} collapsible={false} />
      )}
      <FormLayout defaultOptionality="required">
        <DisplayNameField
          kind={kind}
          value={draft.alias}
          showProblems={showProblems}
          onChange={(alias) => set({ alias })}
        />
        <Choice
          label={COPY.register.place}
          description={COPY.register.placeDescription}
          missing={COPY.register.placeMissing}
          options={PLACE_OPTIONS}
          value={draft.placeId}
          showProblems={showProblems && profile.cell === null}
          onChange={(placeId) => set({ placeId })}
        />
        <CraftRows
          crafts={draft.crafts}
          showProblems={showProblems}
          onChange={(crafts) => set({ crafts })}
        />
        <ReachFields
          languages={draft.languages}
          radius={draft.radius}
          onChange={set}
        />
      </FormLayout>
      <HStack gap={2} hAlign="end">
        <Button label={copy.cancel} onClick={onCancel} />
        <Button label={copy.save} variant="primary" clickAction={handleSave} />
      </HStack>
    </VStack>
  );
}
