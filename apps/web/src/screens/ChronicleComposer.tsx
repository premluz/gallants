import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import { isPostKind, type PostKind } from "@gallants/protocol";
import { useState } from "react";
import { chronicleService } from "../account/service.ts";
import { CHRONICLE_COPY } from "../chronicle/chronicleCopy.ts";
import { contactHint } from "../chronicle/contactCheck.ts";
import type { ScopeRights } from "../store/chronicleMessages.ts";
import { keepPhotos, PhotoPicker } from "./ChronicleImages.tsx";
import type { Act } from "./ChronicleParts.tsx";

const copy = CHRONICLE_COPY.composer;

/** The kinds this persona may post in the scope, news first (REQ-096). */
function kindsFor(rights: ScopeRights): PostKind[] {
  const kinds: PostKind[] = [];
  if (rights.mayPublish) kinds.push("news");
  if (rights.mayPost) kinds.push("member");
  return kinds;
}

export const scopeLabel = (rights: { scope: string; name: string }) =>
  rights.name === "" ? CHRONICLE_COPY.order : rights.name;

interface ComposerProps {
  scopes: readonly ScopeRights[];
  act: Act;
}

/** Only scopes this persona may post in are offered, so nothing is refused later. */
export function ChronicleComposer({ scopes, act }: ComposerProps) {
  const writable = scopes.filter((s) => kindsFor(s).length > 0);
  const [scope, setScope] = useState(writable[0]?.scope ?? "");
  const [chosen, setChosen] = useState<PostKind>("member");
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const rights = writable.find((s) => s.scope === scope) ?? writable[0];
  if (rights === undefined) return null;
  const kinds = kindsFor(rights);
  const kind = kinds.includes(chosen) ? chosen : (kinds[0] ?? chosen);
  const hint = contactHint(body);
  const send = () =>
    act(async () => {
      const media = await keepPhotos(files);
      await chronicleService().publish(rights, kind, body, media);
      setBody("");
      setFiles([]);
    });
  return (
    <Card>
      <VStack gap={3}>
        <Heading level={3}>{copy.heading}</Heading>
        <Selector
          label={copy.where}
          options={writable.map((s) => ({
            value: s.scope,
            label: scopeLabel(s),
          }))}
          value={rights.scope}
          onChange={setScope}
        />
        {kinds.length > 1 && (
          <SegmentedControl
            label={copy.kind}
            value={kind}
            onChange={(value) => isPostKind(value) && setChosen(value)}
          >
            {kinds.map((value) => (
              <SegmentedControlItem
                key={value}
                value={value}
                label={CHRONICLE_COPY.kinds[value]}
              />
            ))}
          </SegmentedControl>
        )}
        <TextArea label={copy.body} value={body} onChange={setBody} />
        <PhotoPicker files={files} onChange={setFiles} />
        {hint !== null && (
          <Banner status="warning" title={CHRONICLE_COPY.hints[hint]} />
        )}
        <Button label={copy.send} onClick={() => void send()} />
      </VStack>
    </Card>
  );
}
