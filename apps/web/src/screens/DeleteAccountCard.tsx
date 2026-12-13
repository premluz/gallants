import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useState } from "react";
import { accountDeletion } from "../account/consoleServices.ts";
import { DELETION_COPY as copy } from "../account/deletionCopy.ts";

/** REQ-041: asked twice, then signed at once; the app reopens on the waiting screen. */
export function DeleteAccountCard() {
  const [isAsking, setIsAsking] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const handleDelete = async () => {
    setIsAsking(false);
    try {
      await accountDeletion().start();
      window.location.reload();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    }
  };
  return (
    <Card>
      <VStack gap={3}>
        <Heading level={2}>{copy.heading}</Heading>
        <Text>{copy.intro}</Text>
        <Text>{copy.offline}</Text>
        {failure === null ? null : (
          <Banner
            status="error"
            title={copy.failed}
            description={failure}
            collapsible={false}
          />
        )}
        <HStack hAlign="end">
          <Button
            label={copy.open}
            variant="destructive"
            onClick={() => setIsAsking(true)}
          />
        </HStack>
        <AlertDialog
          isOpen={isAsking}
          onOpenChange={setIsAsking}
          title={copy.title}
          description={copy.text}
          actionLabel={copy.action}
          onAction={handleDelete}
        />
      </VStack>
    </Card>
  );
}
