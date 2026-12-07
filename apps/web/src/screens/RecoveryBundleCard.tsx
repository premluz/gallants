import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import { recoveryBundles } from "../account/service.ts";
import { bundleInputProblems } from "../bundle/recoveryBundle.ts";
import { COPY } from "../copy.ts";
import {
  BundleFields,
  isUnreachable,
  SealingProgress,
} from "./bundleFields.tsx";

type Run =
  | { status: "idle" }
  | { status: "sealing"; share: number }
  | { status: "stored"; retiredLeft: number }
  | { status: "failed"; message: string };

function Outcome({ run }: { run: Run }) {
  const copy = COPY.bundle;
  if (run.status === "sealing") {
    return <SealingProgress label={copy.sealing} share={run.share} />;
  }
  if (run.status === "stored") {
    return run.retiredLeft > 0 ? (
      <Banner
        status="warning"
        title={copy.stored}
        description={copy.retiredLeft}
        collapsible={false}
      />
    ) : (
      <Banner status="success" title={copy.stored} collapsible={false} />
    );
  }
  if (run.status === "failed") {
    return <Banner status="error" title={run.message} collapsible={false} />;
  }
  return null;
}

/** REQ-032 (b): the member files a sealed copy of the account on the home Keep. */
export function RecoveryBundleCard({ alias }: { alias: string }) {
  const copy = COPY.bundle;
  const [input, setInput] = useState({ passphrase: "", recoveryName: alias });
  const [showProblems, setShowProblems] = useState(false);
  const [run, setRun] = useState<Run>({ status: "idle" });
  const handleStore = async () => {
    const { isNameMissing, isPassphraseShort } = bundleInputProblems(input);
    setShowProblems(true);
    if (isNameMissing || isPassphraseShort) return;
    setRun({ status: "sealing", share: 0 });
    try {
      const { retiredLeft } = await recoveryBundles().store(input, (share) =>
        setRun({ status: "sealing", share }),
      );
      setRun({ status: "stored", retiredLeft });
      setInput({ ...input, passphrase: "" });
      setShowProblems(false);
    } catch (error) {
      const message = isUnreachable(error)
        ? copy.unreachable
        : error instanceof Error
          ? error.message
          : String(error);
      setRun({ status: "failed", message });
    }
  };
  return (
    <Card>
      <VStack gap={4}>
        <Heading level={2}>{copy.heading}</Heading>
        <Text>{copy.intro}</Text>
        <Banner
          status="warning"
          title={copy.warningTitle}
          description={copy.warning}
          collapsible={false}
        />
        <BundleFields
          value={input}
          onChange={setInput}
          showProblems={showProblems}
          isNew
        />
        <Outcome run={run} />
        <HStack hAlign="end">
          <Button
            label={copy.store}
            variant="primary"
            isDisabled={run.status === "sealing"}
            clickAction={handleStore}
          />
        </HStack>
      </VStack>
    </Card>
  );
}
