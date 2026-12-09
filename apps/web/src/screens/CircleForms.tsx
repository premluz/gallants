import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import {
  CIRCLE_KINDS,
  type CircleKind,
  type Hex,
  isHex256,
  JOIN_MODES,
  type JoinMode,
  type PersonaKind,
} from "@gallants/protocol";
import { useState } from "react";
import { CIRCLE_COPY } from "../circles/circleCopy.ts";
import type { Founding } from "../circles/circleEvents.ts";
import { parseCircleCode, parseInviteCode } from "../circles/circleEvents.ts";
import { fieldError } from "./profileInputs.tsx";

const isKind = (value: string): value is CircleKind =>
  CIRCLE_KINDS.some((kind) => kind === value);
const isJoinMode = (value: string): value is JoinMode =>
  JOIN_MODES.some((mode) => mode === value);
const isPersona = (value: string): value is PersonaKind =>
  value === "named" || value === "masked";

/** One code per line; null when any line is not a persona code. */
function coFoundersOf(text: string): Hex[] | null {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
  return lines.every(isHex256) ? lines : null;
}

export function FoundForm({ onFound }: { onFound: (f: Founding) => void }) {
  const copy = CIRCLE_COPY.found;
  const [kind, setKind] = useState<CircleKind>("chapter");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [join, setJoin] = useState<JoinMode>("request");
  const [coFounders, setCoFounders] = useState("");
  const [showProblems, setShowProblems] = useState(false);
  const codes = coFoundersOf(coFounders);
  const nameField = { label: copy.name, value: name, onChange: setName };
  const codesField = {
    label: copy.coFounders,
    description: copy.coFoundersDescription,
    value: coFounders,
    onChange: setCoFounders,
  };
  const submit = () => {
    setShowProblems(true);
    if (name.trim() === "" || codes === null) return;
    onFound({ kind, name: name.trim(), description, join, coFounders: codes });
  };
  return (
    <VStack gap={4}>
      <Heading level={2}>{copy.heading}</Heading>
      <Text>{copy.intro}</Text>
      <SegmentedControl
        label={copy.kind}
        value={kind}
        onChange={(value) => isKind(value) && setKind(value)}
      >
        {CIRCLE_KINDS.map((value) => (
          <SegmentedControlItem
            key={value}
            value={value}
            label={CIRCLE_COPY.kinds[value]}
          />
        ))}
      </SegmentedControl>
      {showProblems && name.trim() === "" ? (
        <TextInput {...nameField} status={fieldError(copy.nameMissing)} />
      ) : (
        <TextInput {...nameField} />
      )}
      <TextArea
        label={copy.description}
        value={description}
        onChange={setDescription}
      />
      <Text type="supporting">{copy.join}</Text>
      <SegmentedControl
        label={copy.join}
        value={join}
        onChange={(value) => isJoinMode(value) && setJoin(value)}
      >
        {JOIN_MODES.map((mode) => (
          <SegmentedControlItem
            key={mode}
            value={mode}
            label={copy.joinModes[mode]}
          />
        ))}
      </SegmentedControl>
      {showProblems && codes === null ? (
        <TextArea {...codesField} status={fieldError(copy.coFoundersBad)} />
      ) : (
        <TextArea {...codesField} />
      )}
      <HStack hAlign="end">
        <Button label={copy.submit} variant="primary" onClick={submit} />
      </HStack>
    </VStack>
  );
}

interface JoinFormProps {
  onJoin: (code: string, persona: PersonaKind) => void;
}

export function JoinForm({ onJoin }: JoinFormProps) {
  const copy = CIRCLE_COPY.join;
  const [code, setCode] = useState("");
  const [persona, setPersona] = useState<PersonaKind>("masked");
  const [showProblems, setShowProblems] = useState(false);
  const isCode =
    parseInviteCode(code) !== null || parseCircleCode(code) !== null;
  const field = { label: copy.code, value: code, onChange: setCode };
  const submit = () => {
    setShowProblems(true);
    if (isCode) onJoin(code.trim(), persona);
  };
  return (
    <VStack gap={4}>
      <Heading level={2}>{copy.heading}</Heading>
      <Text>{copy.intro}</Text>
      {showProblems && !isCode ? (
        <TextArea {...field} status={fieldError(copy.bad)} />
      ) : (
        <TextArea {...field} />
      )}
      <SegmentedControl
        label={copy.as}
        value={persona}
        onChange={(value) => isPersona(value) && setPersona(value)}
      >
        <SegmentedControlItem
          value="masked"
          label={CIRCLE_COPY.persona.masked}
        />
        <SegmentedControlItem value="named" label={CIRCLE_COPY.persona.named} />
      </SegmentedControl>
      <HStack hAlign="end">
        <Button label={copy.submit} variant="primary" onClick={submit} />
      </HStack>
    </VStack>
  );
}
