import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { BundleKeys, Hex } from "@gallants/protocol";
import { useState } from "react";
import { recoveryBundles } from "../account/service.ts";
import { COPY } from "../copy.ts";
import {
  BundleFields,
  EMPTY_BUNDLE_INPUT,
  isUnreachable,
  SealingProgress,
} from "./bundleFields.tsx";

type Run =
  | { status: "idle" }
  | { status: "unsealing"; share: number }
  | { status: "refused"; message: string };

interface BundleRestoreProps {
  onBack: () => void;
  onRestore: (rootSecret: Hex) => Promise<void>;
}

/** REQ-032 (b) on a clean device: only the recovery name and the passphrase. */
export function BundleRestore({ onBack, onRestore }: BundleRestoreProps) {
  const copy = COPY.restore;
  const [input, setInput] = useState(EMPTY_BUNDLE_INPUT);
  const [run, setRun] = useState<Run>({ status: "idle" });
  const handleRestore = async () => {
    setRun({ status: "unsealing", share: 0 });
    let found: { rootSecret: Hex; keys: BundleKeys } | null;
    try {
      found = await recoveryBundles().recover(input, (share) =>
        setRun({ status: "unsealing", share }),
      );
    } catch (error) {
      const message = isUnreachable(error)
        ? copy.unreachable
        : error instanceof Error
          ? error.message
          : String(error);
      setRun({ status: "refused", message });
      return;
    }
    if (found === null) {
      setRun({ status: "refused", message: copy.notFound });
      return;
    }
    await onRestore(found.rootSecret);
    // So a new passphrase chosen on this device retires the bundle it came from.
    await recoveryBundles().adopt(found.keys);
  };
  return (
    <VStack gap={4}>
      <Text>{copy.bundleIntro}</Text>
      <BundleFields
        value={input}
        onChange={setInput}
        showProblems={false}
        isNew={false}
      />
      {run.status === "unsealing" ? (
        <SealingProgress label={copy.unsealing} share={run.share} />
      ) : null}
      {run.status === "refused" ? (
        <Banner status="error" title={run.message} collapsible={false} />
      ) : null}
      <HStack gap={2} hAlign="end">
        <Button label={copy.back} onClick={onBack} />
        <Button
          label={copy.restore}
          variant="primary"
          isDisabled={run.status === "unsealing"}
          clickAction={handleRestore}
        />
      </HStack>
    </VStack>
  );
}
