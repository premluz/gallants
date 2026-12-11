// The image store end to end on any storage (ADR-025, decision 9), as a plain function
// so test:postgres runs the same checks as media.test.ts does on SQLite.
import { createHash } from "node:crypto";
import { EVENT, type Hex, type SignedEvent } from "@gallants/protocol";
import {
  CATO,
  DARA,
  entityId,
  makeEvent,
  ROOT,
} from "@gallants/protocol/testing";
import type { Keep } from "../keep.ts";
import { found } from "./harness.ts";

const IMAGE = Buffer.from("Invented image bytes").toString("base64");
const NOW = 1_000;

function ensure(condition: boolean, message: string): void {
  if (!condition) throw new Error(`media scenario: ${message}`);
}

async function status(keep: Keep, event: SignedEvent): Promise<string> {
  const [decided] = await keep.push([event]);
  if (decided === undefined) throw new Error("media scenario: no outcome");
  return decided.status === "rejected" ? decided.reason : decided.status;
}

const at = (lamport: number, type: string, by: typeof ROOT, fields: object) =>
  makeEvent({
    type,
    by,
    entity: entityId(`media-${type}-${lamport}`),
    lamport,
    fields: { ...fields },
  });

/** Upload, refuse an uncited name, cite, serve by reading, drop on redaction. */
export async function mediaScenario(keep: Keep): Promise<string> {
  await found(keep);
  const charter = { fields: { squires_post: "yes" } };
  ensure(
    (await status(keep, at(3, EVENT.charterSet, ROOT, charter))) === "accepted",
    "the Charter was refused",
  );
  const name: Hex = createHash("sha256")
    .update(Buffer.from(IMAGE, "base64"))
    .digest("hex");
  const post = (lamport: number) =>
    at(lamport, EVENT.postPublished, DARA, {
      kind: "member",
      body: "Invented",
      media: [name],
    });
  ensure((await status(keep, post(4))) === "missing_media", "cited unheld");
  ensure((await keep.media.upload(IMAGE, NOW)) === name, "wrong name");
  const cited = post(5);
  ensure((await status(keep, cited)) === "accepted", "citing post refused");
  const read = (persona: Hex) =>
    keep.media.read(name, persona, (...args) => keep.rules.visible(...args));
  ensure((await read(DARA.publicKey)) === IMAGE, "a reader was not served");
  ensure((await read(CATO.publicKey)) === null, "an outsider was served");
  const redaction = at(6, EVENT.redacted, DARA, {
    target: cited.id,
    reason: "",
  });
  ensure((await status(keep, redaction)) === "accepted", "redaction refused");
  ensure((await read(DARA.publicKey)) === null, "a redacted image was served");
  ensure((await status(keep, post(7))) === "missing_media", "not dropped");
  return "upload, refusal, citation, reading and dropping hold";
}
