// One signed event as a file: how a grant leaves the machine that holds the founding
// key (ADR-032, decision 5). The file carries no secret.
import { readFile, writeFile } from "node:fs/promises";
import { type SignedEvent, verifyEvent } from "@gallants/protocol";

/** Refuses an existing file, so a grant that was never sent is not lost to a retry. */
export async function writeEventFile(
  path: string,
  event: SignedEvent,
): Promise<void> {
  await writeFile(path, `${JSON.stringify(event)}\n`, { flag: "wx" });
}

/** Reads an event and checks its signature: a file can be altered on its way. */
export async function readEventFile(path: string): Promise<SignedEvent> {
  const verdict = verifyEvent(JSON.parse(await readFile(path, "utf8")));
  if (verdict.status !== "valid") {
    throw new Error(`${path} holds no valid event: ${JSON.stringify(verdict)}`);
  }
  return verdict.event;
}
